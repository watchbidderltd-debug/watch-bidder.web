import { IsOptional, IsString } from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  postalCode?: string;

  @IsOptional()
  @IsString()
  postalArea?: string;
}
