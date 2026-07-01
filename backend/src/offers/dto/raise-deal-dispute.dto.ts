import { IsOptional, IsString } from 'class-validator';

// Mirrors the auction-transaction dispute form. Evidence files arrive as
// multipart uploads (handled in the controller), not in the DTO body.
export class RaiseDealDisputeDto {
  @IsString()
  issueCategory: string;

  @IsString()
  description: string;

  @IsString()
  preferredOutcome: string;

  @IsString()
  @IsOptional()
  additionalNotes?: string;
}
