import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { S3Service } from '../s3/s3.service';
import { funnelDraftsTable } from '../database/schema';
import { CreateFunnelDraftDto } from './dto/create-funnel-draft.dto';

const DRAFT_TTL_MS = 24 * 60 * 60 * 1000; // 24h — see Landing Handoff plan notes

@Injectable()
export class FunnelDraftsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
  ) {}

  async create(dto: CreateFunnelDraftDto, file: Express.Multer.File) {
    let photoUrl: string;
    try {
      photoUrl = await this.s3.upload(file, 'funnel-drafts');
    } catch {
      throw new InternalServerErrorException('Photo upload failed');
    }

    const [draft] = await this.db
      .insert(funnelDraftsTable)
      .values({
        brand: dto.brand ?? '',
        model: dto.model ?? '',
        reference: dto.reference ?? '',
        serial: dto.serial ?? '',
        year: dto.year ?? '',
        condition: dto.condition ?? 'Excellent',
        hasBox: dto.hasBox ?? false,
        hasPapers: dto.hasPapers ?? false,
        description: dto.description ?? '',
        aiValuationMin: dto.aiValuationMin ?? 0,
        aiValuationMax: dto.aiValuationMax ?? 0,
        photos: [photoUrl],
        expiresAt: new Date(Date.now() + DRAFT_TTL_MS),
      })
      .returning({ id: funnelDraftsTable.id });

    return { handle: draft.id };
  }

  // Read-only — does not consume. A missing or expired draft both resolve to
  // `null` so the caller has one fallback path for "unknown, used, or
  // expired" per the ticket's explicit requirement (land at step 1, no
  // error). `handle` is already UUID-validated by ParseUUIDPipe at the
  // controller before this runs.
  async findByHandle(handle: string) {
    const [draft] = await this.db
      .select()
      .from(funnelDraftsTable)
      .where(eq(funnelDraftsTable.id, handle))
      .limit(1);

    if (!draft || draft.expiresAt < new Date()) return null;
    return draft;
  }
}
