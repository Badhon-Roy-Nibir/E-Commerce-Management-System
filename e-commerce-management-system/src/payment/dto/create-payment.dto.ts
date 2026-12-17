import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  Min,
  MaxLength,
} from 'class-validator';

import { Type } from 'class-transformer';

export class CreatePaymentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  provider: string;

  @IsOptional()
  @IsString()
  providerReference?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  billId: number;
}