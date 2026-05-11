import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { RentCycle } from '@prisma/client';

export class UpdateRoomDto {
  @IsOptional()
  @IsEnum(RentCycle)
  rentCycle?: RentCycle;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceBaht?: number;
}

