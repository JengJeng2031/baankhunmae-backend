import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import type { AuditActor } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';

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
      items: rows.map((u) => this.toAdminRow(u)),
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

  private toAdminRow(u: {
    id: string;
    email: string;
    displayName: string;
    createdAt: Date;
  }) {
    return {
      id: u.id,
      email: u.email,
      displayName: u.displayName.trim() || u.email,
      createdAt: u.createdAt.toISOString(),
    };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        displayName: true,
        createdAt: true,
      },
    });
    if (!user) {
      throw new NotFoundException('ไม่พบผู้ดูแล');
    }
    return this.toAdminRow(user);
  }

  async update(
    actor: AuditActor | undefined,
    id: string,
    dto: UpdateAdminDto,
  ) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('ไม่พบผู้ดูแล');
    }

    const displayName =
      dto.displayName !== undefined
        ? dto.displayName.trim()
        : existing.displayName;
    const email =
      dto.email !== undefined
        ? dto.email.trim().toLowerCase()
        : existing.email;

    if (!displayName) {
      throw new BadRequestException('กรุณาระบุชื่อผู้ดูแล');
    }

    const data: {
      displayName: string;
      email: string;
      passwordHash?: string;
    } = { displayName, email };

    if (dto.password?.trim()) {
      data.passwordHash = await bcrypt.hash(dto.password, 10);
    }

    try {
      const user = await this.prisma.user.update({
        where: { id },
        data,
        select: {
          id: true,
          email: true,
          displayName: true,
          createdAt: true,
        },
      });

      await this.audit.record(actor, {
        action: 'ADMIN_USER_UPDATE',
        entityType: 'User',
        entityId: user.id,
        summaryTh: `แก้ไขผู้ดูแล ${user.displayName} (${user.email})`,
      });

      return this.toAdminRow(user);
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

  async remove(actor: AuditActor | undefined, id: string) {
    if (actor?.sub === id) {
      throw new ForbiddenException('ไม่สามารถลบบัญชีที่กำลังล็อกอินอยู่');
    }

    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('ไม่พบผู้ดูแล');
    }

    const total = await this.prisma.user.count();
    if (total <= 1) {
      throw new BadRequestException(
        'ต้องมีผู้ดูแลอย่างน้อย 1 คน — ไม่สามารถลบบัญชีสุดท้าย',
      );
    }

    await this.prisma.user.delete({ where: { id } });

    await this.audit.record(actor, {
      action: 'ADMIN_USER_DELETE',
      entityType: 'User',
      entityId: id,
      summaryTh: `ลบผู้ดูแล ${existing.displayName.trim() || existing.email} (${existing.email})`,
    });

    return { ok: true };
  }
}
