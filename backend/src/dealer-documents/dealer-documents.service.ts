import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import {
  dealerApplicationsTable,
  dealerDocumentsTable,
} from '../database/schema';
import { S3Service } from '../s3/s3.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';

export const DEALER_DOC_TYPES = [
  'company_registration',
  'business_address_proof',
  'director_id',
] as const;
export type DealerDocType = (typeof DEALER_DOC_TYPES)[number];

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export interface DealerDocumentMeta {
  id: string;
  dealerApplicationId: string;
  documentType: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: Date;
}

@Injectable()
export class DealerDocumentsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
    private settings: PlatformSettingsService,
  ) {}

  private sanitiseFilename(name: string): string {
    // Strip path components, replace non-alphanum (except . _ -) with _.
    const base = name.split(/[\\/]/).pop() ?? 'file';
    return base.replace(/[^\w.-]/g, '_').slice(0, 200) || 'file';
  }

  private async getApplicationForUser(
    userId: string,
  ): Promise<{ id: string; status: string }> {
    const rows = await this.db
      .select({
        id: dealerApplicationsTable.id,
        status: dealerApplicationsTable.status,
      })
      .from(dealerApplicationsTable)
      .where(eq(dealerApplicationsTable.userId, userId))
      .limit(1);
    if (rows.length === 0) {
      throw new NotFoundException('Dealer application not found');
    }
    return rows[0];
  }

  async listForUser(userId: string): Promise<DealerDocumentMeta[]> {
    const app = await this.getApplicationForUser(userId);
    return this.listForApplication(app.id);
  }

  async listForApplication(
    dealerApplicationId: string,
  ): Promise<DealerDocumentMeta[]> {
    const rows = await this.db
      .select({
        id: dealerDocumentsTable.id,
        dealerApplicationId: dealerDocumentsTable.dealerApplicationId,
        documentType: dealerDocumentsTable.documentType,
        originalFilename: dealerDocumentsTable.originalFilename,
        contentType: dealerDocumentsTable.contentType,
        sizeBytes: dealerDocumentsTable.sizeBytes,
        uploadedAt: dealerDocumentsTable.uploadedAt,
      })
      .from(dealerDocumentsTable)
      .where(eq(dealerDocumentsTable.dealerApplicationId, dealerApplicationId))
      .orderBy(dealerDocumentsTable.uploadedAt);
    return rows;
  }

  async upload(
    userId: string,
    documentType: string,
    file: Express.Multer.File,
  ): Promise<DealerDocumentMeta> {
    if (!DEALER_DOC_TYPES.includes(documentType as DealerDocType)) {
      throw new BadRequestException(
        `documentType must be one of: ${DEALER_DOC_TYPES.join(', ')}`,
      );
    }
    if (!file) throw new BadRequestException('File is required');
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException(
        'Only PDF, JPG, and PNG files are allowed',
      );
    }
    const maxBytes = await this.settings.getNumber(
      'dealer_document_max_bytes',
      10 * 1024 * 1024,
    );
    if (file.size > maxBytes) {
      const mb = Math.round(maxBytes / (1024 * 1024));
      throw new BadRequestException(
        `File exceeds maximum size of ${mb} MB`,
      );
    }

    const app = await this.getApplicationForUser(userId);
    if (app.status !== 'pending' && app.status !== 'draft') {
      throw new ForbiddenException(
        'Documents cannot be modified after application review has started',
      );
    }

    const sanitised = this.sanitiseFilename(file.originalname);
    const key = `dealer-documents/${userId}/${randomUUID()}-${sanitised}`;

    await this.s3.uploadPrivate(file, key);

    // Replace any existing document of the same type for this application.
    const existing = await this.db
      .select({
        id: dealerDocumentsTable.id,
        storageKey: dealerDocumentsTable.storageKey,
      })
      .from(dealerDocumentsTable)
      .where(
        and(
          eq(dealerDocumentsTable.dealerApplicationId, app.id),
          eq(dealerDocumentsTable.documentType, documentType),
        ),
      );
    for (const old of existing) {
      await this.db
        .delete(dealerDocumentsTable)
        .where(eq(dealerDocumentsTable.id, old.id));
      await this.s3.deletePrivateObject(old.storageKey);
    }

    const [inserted] = await this.db
      .insert(dealerDocumentsTable)
      .values({
        dealerApplicationId: app.id,
        documentType,
        originalFilename: file.originalname,
        contentType: file.mimetype,
        sizeBytes: file.size,
        storageKey: key,
      })
      .returning({
        id: dealerDocumentsTable.id,
        dealerApplicationId: dealerDocumentsTable.dealerApplicationId,
        documentType: dealerDocumentsTable.documentType,
        originalFilename: dealerDocumentsTable.originalFilename,
        contentType: dealerDocumentsTable.contentType,
        sizeBytes: dealerDocumentsTable.sizeBytes,
        uploadedAt: dealerDocumentsTable.uploadedAt,
      });
    return inserted;
  }

  async deleteOwn(userId: string, documentId: string): Promise<void> {
    const app = await this.getApplicationForUser(userId);
    if (app.status !== 'pending' && app.status !== 'draft') {
      throw new ForbiddenException(
        'Documents cannot be modified after application review has started',
      );
    }
    const rows = await this.db
      .select({
        id: dealerDocumentsTable.id,
        storageKey: dealerDocumentsTable.storageKey,
      })
      .from(dealerDocumentsTable)
      .where(
        and(
          eq(dealerDocumentsTable.id, documentId),
          eq(dealerDocumentsTable.dealerApplicationId, app.id),
        ),
      )
      .limit(1);
    if (rows.length === 0) throw new NotFoundException('Document not found');

    await this.db
      .delete(dealerDocumentsTable)
      .where(eq(dealerDocumentsTable.id, documentId));
    await this.s3.deletePrivateObject(rows[0].storageKey);
  }

  async getSignedUrlForAdmin(
    dealerApplicationId: string,
    documentId: string,
    mode: 'inline' | 'download',
  ): Promise<{ url: string; expiresAt: string }> {
    const rows = await this.db
      .select({
        id: dealerDocumentsTable.id,
        storageKey: dealerDocumentsTable.storageKey,
        originalFilename: dealerDocumentsTable.originalFilename,
        contentType: dealerDocumentsTable.contentType,
      })
      .from(dealerDocumentsTable)
      .where(
        and(
          eq(dealerDocumentsTable.id, documentId),
          eq(
            dealerDocumentsTable.dealerApplicationId,
            dealerApplicationId,
          ),
        ),
      )
      .limit(1);
    if (rows.length === 0) throw new NotFoundException('Document not found');

    const expiresIn = 60;
    const url = await this.s3.getPrivateSignedUrl(rows[0].storageKey, {
      expiresIn,
      mode,
      filename: rows[0].originalFilename,
      contentType: rows[0].contentType,
    });
    return {
      url,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    };
  }
}
