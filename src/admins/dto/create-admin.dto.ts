import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateAdminDto {
  @IsString()
  @MinLength(1, { message: 'กรุณาระบุชื่อผู้ดูแล' })
  @MaxLength(120)
  displayName: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8, { message: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร' })
  @MaxLength(128)
  password: string;
}
