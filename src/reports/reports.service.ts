import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { compareRoomLabels } from '../rooms/room-display';
import { leaseExpectedEndAt } from './lease-end';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const rooms = await this.prisma.room.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    const totalRooms = await this.prisma.room.count();
    const activeRentals = await this.prisma.rental.count({
      where: { endedAt: null },
    });
    const endedRentals = await this.prisma.rental.count({
      where: { endedAt: { not: null } },
    });
    const totalRenters = await this.prisma.renter.count();

    const byBuilding = await this.prisma.room.groupBy({
      by: ['buildingId'],
      _count: { _all: true },
    });
    const buildings = await this.prisma.building.findMany();
    const buildingRows = buildings
      .map((b) => ({
        id: b.id,
        code: b.code,
        name: b.name,
        roomCount:
          byBuilding.find((x) => x.buildingId === b.id)?._count._all ?? 0,
      }))
      .sort((a, b) => a.code.localeCompare(b.code));

    const statusMap = Object.fromEntries(
      rooms.map((r) => [r.status, r._count._all]),
    ) as Record<string, number>;

    return {
      totalRooms,
      roomsByStatus: {
        vacant: statusMap['vacant'] ?? 0,
        occupied: statusMap['occupied'] ?? 0,
        occupied_warn: statusMap['occupied_warn'] ?? 0,
      },
      activeRentals,
      endedRentals,
      totalRenters,
      buildings: buildingRows,
    };
  }

  /** ห้องที่ admin ตั้งสถานะต้องติดตาม — ไม่มีข้อมูลส่วนบุคคลเต็ม */
  async followUpRooms() {
    const rooms = await this.prisma.room.findMany({
      where: { status: 'occupied_warn' },
      include: {
        building: { select: { id: true, code: true, name: true } },
        rentals: {
          where: { endedAt: null },
          orderBy: { startedAt: 'asc' },
          include: {
            renter: {
              select: {
                title: true,
                firstName: true,
                lastName: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: { buildingId: 'asc' },
    });
    rooms.sort((a, b) =>
      compareRoomLabels(a.buildingId, a.label, b.label),
    );

    return rooms.map((room) => ({
      id: room.id,
      label: room.label,
      building: room.building,
      activeCount: room.rentals.length,
      occupants: room.rentals.map((r) => ({
        rentalId: r.id,
        phone: r.renter.phone,
        displayName: `${r.renter.title}${r.renter.firstName} ${r.renter.lastName}`,
      })),
    }));
  }

  /** สัญญาที่ใกล้หมดอายุหรือเลยกำหนดแล้ว (ยังไม่ปิดสัญญา) */
  async expiringLeases(withinDays = 60) {
    const rentals = await this.prisma.rental.findMany({
      where: { endedAt: null },
      include: {
        room: {
          include: {
            building: { select: { id: true, name: true, code: true } },
          },
        },
        renter: {
          select: {
            title: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
        },
      },
      orderBy: { startedAt: 'asc' },
    });

    const now = new Date();
    const horizon = new Date(now.getTime() + withinDays * MS_PER_DAY);

    const rows = rentals
      .map((r) => {
        const expectedEnd = leaseExpectedEndAt(r.startedAt, r.leaseTermMonths);
        const daysLeft = Math.ceil(
          (expectedEnd.getTime() - now.getTime()) / MS_PER_DAY,
        );
        return {
          rentalId: r.id,
          roomId: r.roomId,
          roomLabel: r.room.label,
          building: r.room.building,
          leaseTermMonths: r.leaseTermMonths,
          startedAt: r.startedAt,
          expectedEndAt: expectedEnd.toISOString(),
          daysLeft,
          phone: r.renter.phone,
          displayName: `${r.renter.title}${r.renter.firstName} ${r.renter.lastName}`,
        };
      })
      .filter(
        (row) => new Date(row.expectedEndAt).getTime() <= horizon.getTime(),
      )
      .sort((a, b) => a.daysLeft - b.daysLeft);

    return { withinDays, items: rows };
  }
}
