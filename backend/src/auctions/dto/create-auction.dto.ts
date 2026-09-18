import { Type, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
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

  // Optional non-binding guide price (whole GBP). Omitted when the seller
  // leaves it blank; does not constrain bidding.
  @IsInt()
  @IsPositive()
  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? Number(value) : undefined))
  expectedPrice?: number;

  // Preset ("15m" | "30m" | "1h" | "6h") or custom whole hours ("{N}h", 1-24).
  @Matches(/^(?:15m|30m|(?:[1-9]|1[0-9]|2[0-4])h)$/, {
    message: 'duration must be 15m, 30m, or a whole number of hours (1-24h)',
  })
  duration: string;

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

  // Landing funnel handoff: id of a funnel_drafts row holding the photo(s)
  // uploaded before this seller had an account. The handle is the
  // authorization — copied and consumed server-side, no file re-upload here.
  @IsUUID()
  @IsOptional()
  draftHandle?: string;
}
