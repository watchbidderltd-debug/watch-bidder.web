import { IsInt, IsOptional, IsPositive, IsString } from 'class-validator';

export class CreateOfferDto {
  // Offered price, whole GBP.
  @IsInt()
  @IsPositive()
  amount: number;

  @IsString()
  @IsOptional()
  message?: string;
}
