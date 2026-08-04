import { IsInt, IsPositive } from 'class-validator';

export class BuyAtAskingPriceDto {
  // The asking price the buyer was actually shown when they confirmed. The
  // service rejects a mismatch, so an owner editing the price mid-flow can
  // never agree a figure the buyer never saw.
  @IsInt()
  @IsPositive()
  expectedPrice: number;
}
