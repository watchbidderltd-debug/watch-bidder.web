import { Type, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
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

class FulfilmentDto {
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  ship: boolean;

  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  meetup: boolean;
}

export class CreateAuctionDto {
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

  @IsNumber()
  @Transform(({ value }) => Number(value))
  aiValuationMin: number;

  @IsNumber()
  @Transform(({ value }) => Number(value))
  aiValuationMax: number;

  @IsIn(['1d', '3d', '7d', '14d', 'custom'])
  duration: string;

  @IsNumber()
  @Min(1)
  @Transform(({ value }) => Number(value))
  customDays: number;

  @ValidateNested()
  @Type(() => FulfilmentDto)
  fulfilment: FulfilmentDto;

  @IsInt()
  @IsPositive()
  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? Number(value) : undefined))
  dealerRadiusMiles?: number;

  // Re-list: id of the prior auction this listing is being cloned from.
  @IsString()
  @IsOptional()
  relistFrom?: string;

  // Re-list: prior-auction photo URLs the seller kept (copied to fresh keys).
  // Multipart sends a single value as a string and repeated values as an array.
  @IsString({ each: true })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : Array.isArray(value) ? value : [value],
  )
  existingPhotos?: string[];
}
