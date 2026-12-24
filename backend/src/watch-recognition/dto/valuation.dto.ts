import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const CONDITIONS = ['Excellent', 'Good', 'Fair', 'Poor'];

// Everything the valuation is based on: the confirmed watch details plus the
// condition step. Sent as JSON, so booleans arrive as booleans.
export class ValuationDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  brand: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  model: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  reference?: string;

  @IsString()
  @IsOptional()
  @MaxLength(10)
  year?: string;

  @IsIn(CONDITIONS)
  condition: string;

  @IsBoolean()
  box: boolean;

  @IsBoolean()
  papers: boolean;
}
