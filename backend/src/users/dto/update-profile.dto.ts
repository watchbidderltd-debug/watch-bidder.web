import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsUrl,
  ValidateNested,
} from 'class-validator';

// Optional dealer website + social links. Each is validated as a URL; keys not
// listed here are rejected by the global whitelist. Extend by adding a field.
export class SocialLinksDto {
  @IsOptional()
  @IsUrl()
  website?: string;

  @IsOptional()
  @IsUrl()
  trustpilot?: string;

  @IsOptional()
  @IsUrl()
  instagram?: string;

  @IsOptional()
  @IsUrl()
  facebook?: string;

  @IsOptional()
  @IsUrl()
  x?: string;

  @IsOptional()
  @IsUrl()
  youtube?: string;
}

export class UpdateProfileDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  @IsPhoneNumber('GB')
  phone: string;

  @IsString()
  @IsNotEmpty()
  postalCode: string;

  @IsOptional()
  @IsString()
  postalArea?: string;

  @IsOptional()
  @IsString()
  addressFormatted?: string;

  @IsOptional()
  @IsString()
  addressPlaceId?: string;

  @IsOptional()
  @IsString()
  addressLatitude?: string;

  @IsOptional()
  @IsString()
  addressLongitude?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => SocialLinksDto)
  socialLinks?: SocialLinksDto;
}
