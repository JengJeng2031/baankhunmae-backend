import { Controller, Get, Query, UseGuards } from '@nestjs/common';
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

  /** ห้องที่ตั้งสถานะต้องติดตาม */
  @Get('follow-up-rooms')
  followUpRooms() {
    return this.reports.followUpRooms();
  }

  /** สัญญาใกล้หมดอายุ / เลยกำหนด (ยังไม่ปิด) */
  @Get('expiring-leases')
  expiringLeases(@Query('withinDays') withinDays?: string) {
    const n = withinDays ? Number.parseInt(withinDays, 10) : 60;
    const days = Number.isFinite(n) && n > 0 ? Math.min(n, 365) : 60;
    return this.reports.expiringLeases(days);
  }
}
