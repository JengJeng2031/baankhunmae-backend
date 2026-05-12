import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuditService } from '../audit/audit.service';

@Controller('audit')
@UseGuards(JwtAuthGuard)
export class AuditLogsController {
  constructor(private readonly audit: AuditService) {}

  @Get('logs')
  logs(@Query('take') take?: string) {
    const n = take ? parseInt(take, 10) : 50;
    return this.audit.list(Number.isFinite(n) ? n : 50);
  }
}
