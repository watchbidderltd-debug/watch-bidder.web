import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';

@Injectable()
export class S3Service {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly endpoint: string | undefined;

  constructor() {
    this.bucket = process.env.S3_BUCKET_NAME!;
    this.endpoint = process.env.AWS_ENDPOINT; // set for R2/MinIO, omit for real S3

    this.client = new S3Client({
      region: process.env.AWS_REGION ?? 'auto',
      ...(this.endpoint && { endpoint: this.endpoint }),
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      },
    });
  }

  async upload(file: Express.Multer.File): Promise<string> {
    const key = `auctions/${Date.now()}-${randomUUID()}-${file.originalname}`;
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

    // Use R2 public URL if provided, otherwise fall back to S3/endpoint URL
    const publicBase = process.env.R2_PUBLIC_URL;
    if (publicBase) {
      return `${publicBase}/${key}`;
    }
    if (this.endpoint) {
      return `${this.endpoint}/${this.bucket}/${key}`;
    }
    return `https://${this.bucket}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
  }
}
