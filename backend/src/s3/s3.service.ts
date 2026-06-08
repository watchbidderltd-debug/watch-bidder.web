import { Injectable, InternalServerErrorException } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  CopyObjectCommand,
  DeleteObjectsCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';

@Injectable()
export class S3Service {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly privateBucket: string;

  constructor() {
    this.bucket = process.env.S3_BUCKET_NAME!;
    const privateBucket = process.env.S3_BUCKET_NAME_PRIVATE;
    if (!privateBucket) {
      throw new Error(
        'S3_BUCKET_NAME_PRIVATE env var is required for dealer document storage',
      );
    }
    this.privateBucket = privateBucket;

    this.client = new S3Client({
      region: process.env.AWS_REGION!,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      },
    });
  }

  extractKey(url: string): string {
    // URL format: https://{bucket}.s3.{region}.amazonaws.com/{key}
    const match = url.match(/\.amazonaws\.com\/(.+)$/);
    if (match) return match[1];
    // R2 public URL: https://pub-xxx.r2.dev/{key}
    const r2match = url.match(/\.r2\.dev\/(.+)$/);
    if (r2match) return r2match[1];
    return url;
  }

  async deleteObjects(urls: string[]): Promise<void> {
    if (urls.length === 0) return;
    const keys = urls.map((u) => this.extractKey(u));
    try {
      await this.client.send(
        new DeleteObjectsCommand({
          Bucket: this.bucket,
          Delete: { Objects: keys.map((Key) => ({ Key })) },
        }),
      );
    } catch (err) {
      console.error('[S3Service] deleteObjects failed:', err);
    }
  }

  async upload(
    file: Express.Multer.File,
    folder = 'auctions',
  ): Promise<string> {
    const key = `${folder}/${Date.now()}-${randomUUID()}-${file.originalname}`;
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
          ContentLength: file.size,
        }),
      );
    } catch (err) {
      console.error('[S3Service] upload failed:', err);
      throw new InternalServerErrorException('Photo upload failed');
    }

    return `https://${this.bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
  }

  // Copy an existing public-bucket object to a fresh key; returns the new URL.
  // Used by auction re-list so the new auction owns its own S3 objects.
  async copyObject(sourceUrl: string, folder = 'auctions'): Promise<string> {
    const sourceKey = this.extractKey(sourceUrl);
    const key = `${folder}/${Date.now()}-${randomUUID()}`;
    try {
      await this.client.send(
        new CopyObjectCommand({
          Bucket: this.bucket,
          CopySource: encodeURI(`${this.bucket}/${sourceKey}`),
          Key: key,
        }),
      );
    } catch (err) {
      console.error('[S3Service] copyObject failed:', err);
      throw new InternalServerErrorException('Photo copy failed');
    }

    return `https://${this.bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
  }

  // Upload to the private bucket; returns the storage key (not a URL).
  // Caller persists the key; access happens via getPrivateSignedUrl below.
  async uploadPrivate(file: Express.Multer.File, key: string): Promise<void> {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.privateBucket,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
          ContentLength: file.size,
        }),
      );
    } catch (err) {
      console.error('[S3Service] uploadPrivate failed:', err);
      throw new InternalServerErrorException('Document upload failed');
    }
  }

  async getPrivateSignedUrl(
    key: string,
    opts: {
      expiresIn?: number;
      mode?: 'inline' | 'download';
      filename?: string;
      contentType?: string;
    } = {},
  ): Promise<string> {
    const expiresIn = opts.expiresIn ?? 60;
    const mode = opts.mode ?? 'inline';
    const safeName = (opts.filename ?? 'document').replace(/"/g, '');
    const disposition =
      mode === 'download'
        ? `attachment; filename="${safeName}"`
        : `inline; filename="${safeName}"`;

    const command = new GetObjectCommand({
      Bucket: this.privateBucket,
      Key: key,
      ResponseContentDisposition: disposition,
      ...(opts.contentType ? { ResponseContentType: opts.contentType } : {}),
    });

    return getSignedUrl(this.client, command, { expiresIn });
  }

  async deletePrivateObject(key: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.privateBucket,
          Key: key,
        }),
      );
    } catch (err) {
      console.error('[S3Service] deletePrivateObject failed:', err);
    }
  }
}
