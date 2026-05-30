import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminsService } from './admins.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { ListAdminsQueryDto } from './dto/list-admins.query.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';

@Controller('admins')
@UseGuards(JwtAuthGuard)
export class AdminsController {
  constructor(private readonly admins: AdminsService) {}

  @Get()
  async list(@Req() req: Request, @Query() query: ListAdminsQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const result = await this.admins.list(page, pageSize);
    return { ...result, actorId: req.user?.sub ?? null };
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.admins.findOne(id);
  }

  @Post()
  create(@Req() req: Request, @Body() body: CreateAdminDto) {
    return this.admins.create(req.user, body);
  }

  @Patch(':id')
  update(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: UpdateAdminDto,
  ) {
    return this.admins.update(req.user, id, body);
  }

  @Delete(':id')
  remove(@Req() req: Request, @Param('id') id: string) {
    return this.admins.remove(req.user, id);
  }
}
