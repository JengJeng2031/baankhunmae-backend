import {
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { TitleTh, VehicleType } from '@prisma/client';

function toInt(value: unknown): number {
  const n = parseInt(String(value).trim(), 10);
  return Number.isNaN(n) ? Number.NaN : n;
}

export class RentalVehicleUpsertDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsEnum(VehicleType)
  type!: VehicleType;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(1)
  plateNumber!: string;

  @IsOptional()
  @IsString()
  vehicleDetails?: string;

  @IsOptional()
  @IsString()
  stickerNumber?: string;

  @IsOptional()
  @IsString()
  remoteCode?: string;
}

export class UpdateRenterDto {
  @IsOptional()
  @IsEnum(TitleTh)
  title?: TitleTh;

  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  /** ส่ง "" เพื่อล้างชื่อเล่น (บันทึกเป็น null) */
  @IsOptional()
  @IsString()
  nickname?: string;

  @IsOptional()
  @Matches(/^\d{9,10}$/)
  phone?: string;

  @IsOptional()
  @IsString()
  @Length(13, 13)
  @Matches(/^\d{13}$/)
  nationalId?: string;

  @IsOptional()
  @Transform(({ value }) => toInt(value))
  @IsInt()
  @Min(1)
  @Max(31)
  birthDay?: number;

  @IsOptional()
  @Transform(({ value }) => toInt(value))
  @IsInt()
  @Min(1)
  @Max(12)
  birthMonth?: number;

  @IsOptional()
  @Transform(({ value }) => toInt(value))
  @IsInt()
  @Min(1900)
  @Max(2100)
  birthYear?: number;

  @IsOptional()
  @IsString()
  nationality?: string;

  @IsOptional()
  @IsString()
  addressLine?: string;

  @IsOptional()
  @IsString()
  subdistrict?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  province?: string;

  @IsOptional()
  @Matches(/^\d{5}$/)
  postalCode?: string;

  /** วันที่เริ่มเข้าพัก (YYYY-MM-DD) — อัปเดตวันเริ่มสัญญาเช่า */
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startedAt?: string;

  /** ระยะสัญญาเช่า (เดือน) — 6 / 12 / 24 */
  @IsOptional()
  @Transform(({ value }) => toInt(value))
  @IsInt()
  @IsIn([6, 12, 24])
  leaseTermMonths?: number;

  /**
   * เมื่อระบุ: แทนที่ยานพาหนะทั้งหมดของรายการเช่านี้ตามรายการ (ว่าง = ไม่มีรถที่บันทึก)
   * แต่ละคัน: ถ้ามี id ที่ตรงของ rental → อัปเดต ไม่เช่นนั้นสร้างใหม่
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RentalVehicleUpsertDto)
  vehicles?: RentalVehicleUpsertDto[];
}
