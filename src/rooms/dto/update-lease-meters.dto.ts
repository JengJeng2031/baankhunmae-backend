import { IsNumber, IsOptional, Min } from 'class-validator';

export class UpdateLeaseMetersDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(0)
  waterMeterOnMoveIn?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(0)
  electricMeterOnMoveIn?: number;
}
