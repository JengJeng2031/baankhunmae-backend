import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { createReadStream } from 'fs';
import { stat } from 'fs/promises';
import * as path from 'path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('__internal/files')
@UseGuards(JwtAuthGuard)
export class InternalFilesController {
  /** สตรีมไฟล์จากโฟลเดอร์ `uploads/` — ต้องมี JWT (เรียกผ่าน Next `/api/files/...`) */
  @Get('stream')
  async stream(@Query('rel') rel: string): Promise<StreamableFile> {
    if (!rel?.trim()) {
      throw new BadRequestException('Missing rel');
    }
    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    const abs = path.resolve(uploadsRoot, rel);
    const relToRoot = path.relative(uploadsRoot, abs);
    if (relToRoot.startsWith('..') || path.isAbsolute(relToRoot)) {
      throw new ForbiddenException();
    }
    try {
      const st = await stat(abs);
      if (!st.isFile()) {
        throw new NotFoundException();
      }
    } catch (e) {
      if (e instanceof NotFoundException || e instanceof ForbiddenException) {
        throw e;
      }
      throw new NotFoundException();
    }
    return new StreamableFile(createReadStream(abs));
  }
}
