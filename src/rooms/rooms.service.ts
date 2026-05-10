import { Injectable, NotFoundException } from '@nestjs/common';
import { RoomStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type FloorPlanSectionDto = {
  floor: number;
  rooms: {
    id: string;
    label: string;
    status: RoomStatus;
  }[];
};

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  async getFloorPlan(): Promise<FloorPlanSectionDto[]> {
    const rooms = await this.prisma.room.findMany({
      orderBy: [{ floor: 'asc' }, { label: 'asc' }],
    });
    const byFloor = new Map<number, FloorPlanSectionDto['rooms']>();
    for (const r of rooms) {
      const list = byFloor.get(r.floor) ?? [];
      list.push({
        id: r.id,
        label: r.label,
        status: r.status,
      });
      byFloor.set(r.floor, list);
    }
    return [...byFloor.entries()]
      .sort(([a], [b]) => a - b)
      .map(([floor, sectionRooms]) => ({ floor, rooms: sectionRooms }));
  }

  async findOne(id: string) {
    const room = await this.prisma.room.findUnique({ where: { id } });
    if (!room) {
      throw new NotFoundException('Room not found');
    }
    return {
      id: room.id,
      floor: room.floor,
      label: room.label,
      status: room.status,
    };
  }
}
