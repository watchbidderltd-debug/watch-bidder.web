import { Type, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  ValidateNested,
} from 'class-validator';

// Multer sends all multipart fields as strings — @Transform coerces them
// before class-validator runs.

class AccessoriesDto {
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  box: boolean;

  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  papers: boolean;
}

export const INVENTORY_STATUSES = [
  'available',
  'reserved',
  'sold',
  'hidden',
] as const;

export class CreateInventoryItemDto {
  @IsString()
  brand: string;

  @IsString()
  model: string;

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
  condition: string;

  @ValidateNested()
  @Type(() => AccessoriesDto)
  accessories: AccessoriesDto;

  @IsString()
  @IsOptional()
  description?: string;

  // Optional asking price (whole GBP). Omitted when left blank.
  @IsInt()
  @IsPositive()
  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? Number(value) : undefined))
  askingPrice?: number;

  @IsIn(INVENTORY_STATUSES)
  @IsOptional()
  status?: (typeof INVENTORY_STATUSES)[number];
}
