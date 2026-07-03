import { IsString, MaxLength, MinLength } from 'class-validator';

// A support request from the Contact Support form. User/role context is derived
// server-side from the session, never trusted from the client.
export class CreateSupportRequestDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  category: string;

  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  message: string;
}
