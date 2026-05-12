import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Prisma as PrismaTypes } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type AuditActor = { sub: string; email: string };

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    actor: AuditActor | undefined,
    input: {
      action: string;
      entityType?: string;
      entityId?: string;
      summaryTh: string;
      meta?: Record<string, unknown>;
    },
  ): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        summaryTh: input.summaryTh,
        meta:
          input.meta === undefined
            ? undefined
            : (input.meta as PrismaTypes.InputJsonValue),
        actorUserId: actor?.sub ?? null,
        actorEmail: actor?.email || null,
      },
    });
  }

  async list(take: number) {
    const n = Math.min(Math.max(take, 1), 200);
    try {
      const items = await this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: n,
      });
      return { items };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const missingTable =
        (e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === 'P2021') ||
        /AuditLog|audit_log|does not exist/i.test(msg);
      if (missingTable) {
        return {
          items: [],
          migrationPending: true as const,
          noticeTh:
            'ยังไม่มีตารางประวัติใน DB — รัน prisma migrate deploy (หรือ migrate dev) ใน baankhunmae-backend',
        };
      }
      throw e;
    }
  }
}
