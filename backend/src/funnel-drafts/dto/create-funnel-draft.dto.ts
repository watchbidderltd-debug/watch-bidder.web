import { Transform } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

// Multer sends all multipart fields as strings — @Transform coerces them
// before class-validator runs (same convention as CreateAuctionDto).
export class CreateFunnelDraftDto {
  @IsString()
  @IsOptional()
  brand?: string;

  @IsString()
  @IsOptional()
  model?: string;

  @IsString()
  @IsOptional()
  reference?: string;

  @IsString()
  @IsOptional()
  serial?: string;

  @IsString()
  @IsOptional()
  year?: string;

  @IsString()
  @IsOptional()
  condition?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  hasBox?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  hasPapers?: boolean;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? Number(value) : undefined))
  aiValuationMin?: number;

  @IsNumber()
  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? Number(value) : undefined))
  aiValuationMax?: number;
}
