import {
  Allow,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { TitleTh, VehicleType } from '@prisma/client';

/** FormData / multipart sends numbers as strings — coerce before @IsInt runs. */
function toInt(value: unknown): number {
  const n = parseInt(String(value).trim(), 10);
  return Number.isNaN(n) ? Number.NaN : n;
}

export class CreateRentalDto {
  // ข้อมูลหลัก
  @IsEnum(TitleTh)
  title: TitleTh;

  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsString()
  @IsNotEmpty()
  lastName: string;

  @IsOptional()
  @IsString()
  nickname?: string;

  // ไม่ต้องใส่ขีด, เช่น 0815578945
  @Matches(/^\d{9,10}$/)
  phone: string;

  @IsString()
  @Length(13, 13)
  @Matches(/^\d{13}$/)
  nationalId: string;

  @Transform(({ value }) => toInt(value))
  @IsInt()
  @Min(1)
  @Max(31)
  birthDay: number;

  @Transform(({ value }) => toInt(value))
  @IsInt()
  @Min(1)
  @Max(12)
  birthMonth: number;

  // ค.ศ.
  @Transform(({ value }) => toInt(value))
  @IsInt()
  @Min(1900)
  @Max(2100)
  birthYear: number;

  @IsOptional()
  @IsString()
  nationality?: string;

  // address
  @IsString()
  @IsNotEmpty()
  addressLine: string;

  @IsString()
  @IsNotEmpty()
  subdistrict: string;

  @IsString()
  @IsNotEmpty()
  district: string;

  @IsString()
  @IsNotEmpty()
  province: string;

  @IsString()
  @Matches(/^\d{5}$/)
  postalCode: string;

  // ข้อมูลเพิ่มเติม: ยานพาหนะคันที่ 1
  @IsOptional()
  @IsEnum(VehicleType)
  vehicle1Type?: VehicleType;

  @IsOptional()
  @IsString()
  plateNumber?: string;

  @IsOptional()
  @IsString()
  vehicleDetails?: string;

  @IsOptional()
  @IsString()
  stickerNumber?: string;

  @IsOptional()
  @IsString()
  remoteCode?: string;

  // JSON string for multiple vehicles (multipart field)
  @Allow()
  @IsOptional()
  @IsString()
  vehiclesJson?: string;

  /** วันเริ่มเข้าพัก (ค.ศ.) รูปแบบ YYYY-MM-DD — ถ้าไม่ส่งใช้เวลาปัจจุบัน */
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined || value === null || String(value).trim() === ''
      ? undefined
      : String(value).trim(),
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startedAt?: string;

  /** ระยะสัญญาเช่า (เดือน) */
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || String(value).trim() === '')
      return undefined;
    return toInt(value);
  })
  @IsInt()
  @IsIn([6, 12, 24])
  leaseTermMonths?: number;
}

