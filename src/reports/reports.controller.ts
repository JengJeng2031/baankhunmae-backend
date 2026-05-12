import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** สรุปตัวเลขสำหรับหน้า “ภาพรวม” — ไม่มีข้อมูลส่วนบุคคล */
  @Get('overview')
  overview() {
    return this.reports.overview();
  }
}
