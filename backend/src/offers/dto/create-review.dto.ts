import {
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const REVIEW_OUTCOMES = ['completed', 'no_fault', 'backed_out'] as const;
export type ReviewOutcome = (typeof REVIEW_OUTCOMES)[number];

export class CreateReviewDto {
  // Star rating, 1–5.
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  comment: string;

  @IsIn(REVIEW_OUTCOMES)
  outcome: ReviewOutcome;
}
