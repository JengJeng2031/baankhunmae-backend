import {
  ConflictException,
  Injectable,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import type { AuditActor } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAdminDto } from './dto/create-admin.dto';

@Injectable()
export class AdminsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(page: number, pageSize: number) {
    const skip = (page - 1) * pageSize;
    const [total, rows] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          email: true,
          displayName: true,
          createdAt: true,
        },
      }),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    return {
      items: rows.map((u) => ({
        id: u.id,
        email: u.email,
        displayName: u.displayName.trim() || u.email,
        createdAt: u.createdAt.toISOString(),
      })),
      page,
      pageSize,
      total,
      totalPages,
    };
  }

  async create(actor: AuditActor | undefined, dto: CreateAdminDto) {
    const email = dto.email.trim().toLowerCase();
    const displayName = dto.displayName.trim();
    const passwordHash = await bcrypt.hash(dto.password, 10);

    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          displayName,
          passwordHash,
        },
        select: {
          id: true,
          email: true,
          displayName: true,
          createdAt: true,
        },
      });

      await this.audit.record(actor, {
        action: 'ADMIN_USER_CREATE',
        entityType: 'User',
        entityId: user.id,
        summaryTh: `เพิ่มผู้ดูแล ${displayName} (${email})`,
      });

      return {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        createdAt: user.createdAt.toISOString(),
      };
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException('อีเมลนี้มีในระบบแล้ว');
      }
      throw e;
    }
  }
}
