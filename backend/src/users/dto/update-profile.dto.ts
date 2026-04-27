import {
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  IsString,
} from 'class-validator';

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
}
