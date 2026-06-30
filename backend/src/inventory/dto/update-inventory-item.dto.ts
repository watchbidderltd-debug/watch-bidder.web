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
import { INVENTORY_STATUSES } from './create-inventory-item.dto';

class AccessoriesDto {
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  box: boolean;

  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  papers: boolean;
}

// All fields optional — a PATCH may change only the status, only the price,
// or the full set of details and photos.
export class UpdateInventoryItemDto {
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

  @ValidateNested()
  @Type(() => AccessoriesDto)
  @IsOptional()
  accessories?: AccessoriesDto;

  @IsString()
  @IsOptional()
  description?: string;

  // Asking price (whole GBP). Send 0 or empty to clear — see controller.
  @IsInt()
  @IsPositive()
  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? Number(value) : undefined))
  askingPrice?: number;

  @IsIn(INVENTORY_STATUSES)
  @IsOptional()
  status?: (typeof INVENTORY_STATUSES)[number];

  // Whether the asking price should be cleared to null on this update.
  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  clearAskingPrice?: boolean;

  // Photo URLs the dealer kept; any current photo not in this list is removed
  // from S3. Multipart sends a single value as a string, repeated as an array.
  @IsString({ each: true })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : Array.isArray(value) ? value : [value],
  )
  existingPhotos?: string[];
}
