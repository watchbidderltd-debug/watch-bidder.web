import { Injectable, InternalServerErrorException } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';

@Injectable()
export class S3Service {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    this.bucket = process.env.S3_BUCKET_NAME!;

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

  async upload(file: Express.Multer.File, folder = 'auctions'): Promise<string> {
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
}
