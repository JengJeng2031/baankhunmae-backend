import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { RentCycle, RoomStatus } from '@prisma/client';

export class UpdateRoomDto {
  @IsOptional()
  @IsEnum(RentCycle)
  rentCycle?: RentCycle;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceBaht?: number;

  /** สถานะห้อง — `occupied_warn` = ต้องติดตาม (admin ตั้งเอง) */
  @IsOptional()
  @IsEnum(RoomStatus)
  status?: RoomStatus;
}

