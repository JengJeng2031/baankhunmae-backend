import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminsService } from './admins.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { ListAdminsQueryDto } from './dto/list-admins.query.dto';

@Controller('admins')
@UseGuards(JwtAuthGuard)
export class AdminsController {
  constructor(private readonly admins: AdminsService) {}

  @Get()
  list(@Query() query: ListAdminsQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    return this.admins.list(page, pageSize);
  }

  @Post()
  create(@Req() req: Request, @Body() body: CreateAdminDto) {
    return this.admins.create(req.user, body);
  }
}
