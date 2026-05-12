import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
}
