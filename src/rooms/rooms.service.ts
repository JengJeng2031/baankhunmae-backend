import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PrismaClient,
  RentCycle,
  RoomStatus,
  TitleTh,
  VehicleType,
} from '@prisma/client';

type PrismaTransactionClient = Parameters<
  Parameters<PrismaClient['$transaction']>[0]
>[0];
import { PrismaService } from '../prisma/prisma.service';
import { compareRoomLabels } from './room-display';
import { UpdateRoomDto } from './dto/update-room.dto';
import { CreateRentalDto } from './dto/createRental.dto';
import { CreateRoomInventoryItemDto } from './dto/create-room-inventory-item.dto';
import { UpdateLeaseMetersDto } from './dto/update-lease-meters.dto';
import { UpdateRoomInventoryItemDto } from './dto/update-room-inventory-item.dto';
import {
  RentalVehicleUpsertDto,
  UpdateRenterDto,
} from './dto/update-renter.dto';
import {
  assertLeaseTermMonths,
  LEASE_TERM_MAX_MONTHS,
  LEASE_TERM_MIN_MONTHS,
  parseLeaseTermMonthsOptional,
} from './lease-term';
import * as path from 'path';
import * as fs from 'fs/promises';

export type FloorPlanSectionDto = {
  building: {
    id: string;
    code: string;
    name: string;
  };
  rooms: {
    id: string;
    label: string;
    status: RoomStatus;
    rentCycle: RentCycle;
    priceBaht: number;
  }[];
};

/** สูงสุดผู้เข้าพักพร้อมกันต่อห้อง (ผู้เช่า = 1 Rental) */
const MAX_ACTIVE_RENTALS_PER_ROOM = 2;

const MAX_RENTER_DOCUMENTS = 10;
const MAX_VEHICLE_PHOTOS = 10;

function parseRentalStartedAt(raw?: string): Date {
  if (!raw?.trim()) return new Date();
  const s = raw.trim();
  const d = new Date(`${s}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestException('วันที่เข้าพักไม่ถูกต้อง');
  }
  return d;
}

/** วันสิ้นสุดสัญญาโดยประมาณ (เริ่ม + N เดือน ปฏิทิน UTC) — ใช้สำหรับแสดงผล / PDF ในอนาคต */
function leaseExpectedEndAtIso(startedAt: Date, leaseTermMonths: number): string {
  const d = new Date(startedAt.getTime());
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + leaseTermMonths);
  if (d.getUTCDate() !== day) {
    d.setUTCDate(0);
  }
  return d.toISOString();
}

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Stored path → URL path served by `/_files/` static (see main.ts). */
  static uploadsRelativePath(storedPath: string): string {
    const norm = storedPath.replace(/\\/g, '/').trim();
    const lower = norm.toLowerCase();
    const marker = '/uploads/';
    const i = lower.lastIndexOf(marker);
    if (i !== -1) {
      return norm.slice(i + marker.length);
    }
    if (lower.startsWith('uploads/')) {
      return norm.slice('uploads/'.length);
    }
    return norm;
  }

  uploadsPublicHref(storedPath: string): string {
    const rel = RoomsService.uploadsRelativePath(storedPath);
    return (
      '/_files/' +
      rel
        .split('/')
        .filter((s) => s.length > 0)
        .map((segment) => encodeURIComponent(segment))
        .join('/')
    );
  }

  async getFloorPlan(): Promise<FloorPlanSectionDto[]> {
    const rooms = await this.prisma.room.findMany({
      include: { building: true },
      orderBy: { buildingId: 'asc' },
    });
    const byBuilding = new Map<
      string,
      { building: FloorPlanSectionDto['building']; rooms: FloorPlanSectionDto['rooms'] }
    >();
    for (const r of rooms) {
      const entry = byBuilding.get(r.buildingId) ?? {
        building: { id: r.building.id, code: r.building.code, name: r.building.name },
        rooms: [],
      };
      entry.rooms.push({
        id: r.id,
        label: r.label,
        status: r.status,
        rentCycle: r.rentCycle,
        priceBaht: r.priceBaht,
      });
      byBuilding.set(r.buildingId, entry);
    }
    for (const entry of byBuilding.values()) {
      const buildingId = entry.building.id;
      entry.rooms.sort((a, b) =>
        compareRoomLabels(buildingId, a.label, b.label),
      );
    }
    return [...byBuilding.values()].sort((a, b) =>
      a.building.code.localeCompare(b.building.code),
    );
  }

  async findOne(id: string) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: {
        building: true,
        inventoryItems: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!room) {
      throw new NotFoundException('Room not found');
    }
    const activeRentals = await this.prisma.rental.findMany({
      where: { roomId: room.id, endedAt: null },
      orderBy: { startedAt: 'asc' },
      include: {
        renter: true,
        vehicles: true,
      },
    });
    const activeRentalsPayload = activeRentals.map((activeRental) => ({
      id: activeRental.id,
      startedAt: activeRental.startedAt,
      renter: {
        id: activeRental.renter.id,
        title: activeRental.renter.title,
        firstName: activeRental.renter.firstName,
        lastName: activeRental.renter.lastName,
        nickname: activeRental.renter.nickname,
        phone: activeRental.renter.phone,
        nationalId: activeRental.renter.nationalId,
        addressLine: activeRental.renter.addressLine,
        subdistrict: activeRental.renter.subdistrict,
        district: activeRental.renter.district,
        province: activeRental.renter.province,
        postalCode: activeRental.renter.postalCode,
      },
      vehicles: activeRental.vehicles.map((v) => ({
        id: v.id,
        type: v.type,
        plateNumber: v.plateNumber,
      })),
      waterMeterOnMoveIn: activeRental.waterMeterOnMoveIn,
      electricMeterOnMoveIn: activeRental.electricMeterOnMoveIn,
      leaseDocuments: {
        invoice: activeRental.leaseInvoiceFilePath
          ? this.uploadsPublicHref(activeRental.leaseInvoiceFilePath)
          : null,
        moveInReceipt: activeRental.leaseMoveInReceiptFilePath
          ? this.uploadsPublicHref(activeRental.leaseMoveInReceiptFilePath)
          : null,
        depositReceipt: activeRental.leaseDepositReceiptFilePath
          ? this.uploadsPublicHref(activeRental.leaseDepositReceiptFilePath)
          : null,
        paymentReceipt: activeRental.leasePaymentReceiptFilePath
          ? this.uploadsPublicHref(activeRental.leasePaymentReceiptFilePath)
          : null,
      },
      leaseTermMonths: activeRental.leaseTermMonths,
      leaseExpectedEndAt: leaseExpectedEndAtIso(
        activeRental.startedAt,
        activeRental.leaseTermMonths,
      ),
    }));

    const primary = activeRentalsPayload[0] ?? null;

    const endedRentals = await this.prisma.rental.findMany({
      where: { roomId: room.id, endedAt: { not: null } },
      orderBy: { endedAt: 'desc' },
      take: 20,
      include: {
        renter: {
          select: {
            title: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    return {
      id: room.id,
      building: {
        id: room.building.id,
        code: room.building.code,
        name: room.building.name,
      },
      floor: room.floor,
      label: room.label,
      status: room.status,
      rentCycle: room.rentCycle,
      priceBaht: room.priceBaht,
      inventoryItems: room.inventoryItems.map((it) => ({
        id: it.id,
        name: it.name,
        quantity: it.quantity,
        note: it.note,
      })),
      activeRentals: activeRentalsPayload,
      endedRentals: endedRentals.map((r) => ({
        id: r.id,
        startedAt: r.startedAt,
        endedAt: r.endedAt,
        renter: {
          title: r.renter.title,
          firstName: r.renter.firstName,
          lastName: r.renter.lastName,
        },
      })),
      /** @deprecated use activeRentals — kept for older clients */
      activeRental: primary,
    };
  }

  /** Rental for this room (รวมที่สิ้นสุดแล้ว) — use `endedAt` to block edits. */
  async getActiveRentalDetail(roomId: string, rentalId: string) {
    const rental = await this.prisma.rental.findFirst({
      where: { id: rentalId, roomId },
      include: {
        renter: {
          include: {
            documents: true,
          },
        },
        vehicles: { include: { photos: true } },
        room: { include: { building: true } },
      },
    });
    if (!rental) {
      throw new NotFoundException('Rental not found');
    }
    return {
      id: rental.id,
      startedAt: rental.startedAt,
      endedAt: rental.endedAt,
      room: {
        id: rental.room.id,
        label: rental.room.label,
        buildingId: rental.room.building.id,
        buildingCode: rental.room.building.code,
        buildingName: rental.room.building.name,
      },
      renter: {
        id: rental.renter.id,
        title: rental.renter.title,
        firstName: rental.renter.firstName,
        lastName: rental.renter.lastName,
        nickname: rental.renter.nickname,
        phone: rental.renter.phone,
        nationalId: rental.renter.nationalId,
        birthDay: rental.renter.birthDay,
        birthMonth: rental.renter.birthMonth,
        birthYear: rental.renter.birthYear,
        nationality: rental.renter.nationality,
        addressLine: rental.renter.addressLine,
        subdistrict: rental.renter.subdistrict,
        district: rental.renter.district,
        province: rental.renter.province,
        postalCode: rental.renter.postalCode,
        documentCount: rental.renter.documents.length,
        documentImages: rental.renter.documents.map((d) => ({
          id: d.id,
          path: this.uploadsPublicHref(d.filePath),
        })),
      },
      vehicles: rental.vehicles.map((v) => ({
        id: v.id,
        type: v.type,
        plateNumber: v.plateNumber,
        details: v.details,
        stickerNumber: v.stickerNumber,
        remoteCode: v.remoteCode,
        photoCount: v.photos.length,
        photoImages: v.photos.map((p) => ({
          id: p.id,
          path: this.uploadsPublicHref(p.filePath),
        })),
      })),
      waterMeterOnMoveIn: rental.waterMeterOnMoveIn,
      electricMeterOnMoveIn: rental.electricMeterOnMoveIn,
      leaseDocuments: {
        invoice: rental.leaseInvoiceFilePath
          ? this.uploadsPublicHref(rental.leaseInvoiceFilePath)
          : null,
        moveInReceipt: rental.leaseMoveInReceiptFilePath
          ? this.uploadsPublicHref(rental.leaseMoveInReceiptFilePath)
          : null,
        depositReceipt: rental.leaseDepositReceiptFilePath
          ? this.uploadsPublicHref(rental.leaseDepositReceiptFilePath)
          : null,
        paymentReceipt: rental.leasePaymentReceiptFilePath
          ? this.uploadsPublicHref(rental.leasePaymentReceiptFilePath)
          : null,
      },
      leaseTermMonths: rental.leaseTermMonths,
      leaseExpectedEndAt: leaseExpectedEndAtIso(
        rental.startedAt,
        rental.leaseTermMonths,
      ),
    };
  }

  async updateLeaseMeters(
    roomId: string,
    rentalId: string,
    dto: UpdateLeaseMetersDto,
  ) {
    const rental = await this.prisma.rental.findFirst({
      where: { id: rentalId, roomId, endedAt: null },
    });
    if (!rental) {
      throw new NotFoundException('Rental not found');
    }

    const data: {
      waterMeterOnMoveIn?: number;
      electricMeterOnMoveIn?: number;
    } = {};
    if (dto.waterMeterOnMoveIn !== undefined) {
      data.waterMeterOnMoveIn = dto.waterMeterOnMoveIn;
    }
    if (dto.electricMeterOnMoveIn !== undefined) {
      data.electricMeterOnMoveIn = dto.electricMeterOnMoveIn;
    }
    if (Object.keys(data).length === 0) {
      return { ok: true };
    }

    await this.prisma.rental.update({
      where: { id: rentalId },
      data,
    });
    return { ok: true };
  }

  async uploadLeaseDocuments(
    roomId: string,
    rentalId: string,
    files: {
      invoice?: Express.Multer.File[];
      moveInReceipt?: Express.Multer.File[];
      depositReceipt?: Express.Multer.File[];
      paymentReceipt?: Express.Multer.File[];
    },
  ) {
    const rental = await this.prisma.rental.findFirst({
      where: { id: rentalId, roomId, endedAt: null },
    });
    if (!rental) {
      throw new NotFoundException('Rental not found');
    }

    const dir = path.join('uploads', 'rentals', rentalId, 'lease');
    const data: {
      leaseInvoiceFilePath?: string;
      leaseMoveInReceiptFilePath?: string;
      leaseDepositReceiptFilePath?: string;
      leasePaymentReceiptFilePath?: string;
    } = {};

    const specs = [
      {
        incoming: files.invoice?.[0],
        field: 'leaseInvoiceFilePath' as const,
      },
      {
        incoming: files.moveInReceipt?.[0],
        field: 'leaseMoveInReceiptFilePath' as const,
      },
      {
        incoming: files.depositReceipt?.[0],
        field: 'leaseDepositReceiptFilePath' as const,
      },
      {
        incoming: files.paymentReceipt?.[0],
        field: 'leasePaymentReceiptFilePath' as const,
      },
    ];

    for (const { incoming, field } of specs) {
      if (!incoming) continue;
      const stored = await this.saveUploads([incoming], dir);
      if (stored[0]) {
        data[field] = stored[0];
      }
    }

    if (Object.keys(data).length === 0) {
      return { ok: true, updated: 0 };
    }

    await this.prisma.rental.update({
      where: { id: rentalId },
      data,
    });

    return { ok: true, updated: Object.keys(data).length };
  }

  async createInventoryItem(roomId: string, dto: CreateRoomInventoryItemDto) {
    await this.ensureRoom(roomId);
    return this.prisma.roomInventoryItem.create({
      data: {
        roomId,
        name: dto.name.trim(),
        quantity: dto.quantity ?? 1,
        note: dto.note?.trim() ? dto.note.trim() : null,
      },
    });
  }

  async updateInventoryItem(
    roomId: string,
    itemId: string,
    dto: UpdateRoomInventoryItemDto,
  ) {
    const item = await this.prisma.roomInventoryItem.findFirst({
      where: { id: itemId, roomId },
    });
    if (!item) {
      throw new NotFoundException('Inventory item not found');
    }

    const data: {
      name?: string;
      quantity?: number;
      note?: string | null;
    } = {};
    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }
    if (dto.quantity !== undefined) {
      data.quantity = dto.quantity;
    }
    if (dto.note !== undefined) {
      data.note = dto.note.trim() === '' ? null : dto.note.trim();
    }

    if (Object.keys(data).length === 0) {
      return item;
    }

    return this.prisma.roomInventoryItem.update({
      where: { id: itemId },
      data,
    });
  }

  async deleteInventoryItem(roomId: string, itemId: string) {
    const item = await this.prisma.roomInventoryItem.findFirst({
      where: { id: itemId, roomId },
    });
    if (!item) {
      throw new NotFoundException('Inventory item not found');
    }
    await this.prisma.roomInventoryItem.delete({ where: { id: itemId } });
    return { ok: true };
  }

  async updateRenterForRental(
    roomId: string,
    rentalId: string,
    dto: UpdateRenterDto,
  ) {
    const rental = await this.prisma.rental.findFirst({
      where: { id: rentalId, roomId, endedAt: null },
      include: { renter: true },
    });
    if (!rental) {
      throw new NotFoundException('Rental not found');
    }
    const data: Record<string, unknown> = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.firstName !== undefined) data.firstName = dto.firstName;
    if (dto.lastName !== undefined) data.lastName = dto.lastName;
    if (dto.nickname !== undefined)
      data.nickname = dto.nickname.trim() === '' ? null : dto.nickname.trim();
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.nationalId !== undefined) data.nationalId = dto.nationalId;
    if (dto.birthDay !== undefined) data.birthDay = dto.birthDay;
    if (dto.birthMonth !== undefined) data.birthMonth = dto.birthMonth;
    if (dto.birthYear !== undefined) data.birthYear = dto.birthYear;
    if (dto.nationality !== undefined)
      data.nationality = dto.nationality?.trim() || 'ไม่ระบุ';
    if (dto.addressLine !== undefined) data.addressLine = dto.addressLine;
    if (dto.subdistrict !== undefined) data.subdistrict = dto.subdistrict;
    if (dto.district !== undefined) data.district = dto.district;
    if (dto.province !== undefined) data.province = dto.province;
    if (dto.postalCode !== undefined) data.postalCode = dto.postalCode;

    const hasRenterPatch = Object.keys(data).length > 0;
    const hasVehiclePatch = dto.vehicles !== undefined;

    const rentalPatch: {
      startedAt?: Date;
      leaseTermMonths?: number;
    } = {};
    if (dto.startedAt !== undefined) {
      rentalPatch.startedAt = parseRentalStartedAt(dto.startedAt);
    }
    if (dto.leaseTermMonths !== undefined) {
      try {
        rentalPatch.leaseTermMonths = assertLeaseTermMonths(dto.leaseTermMonths);
      } catch {
        throw new BadRequestException(
          `ระยะสัญญาเช่าต้องเป็นจำนวนเต็ม ${LEASE_TERM_MIN_MONTHS}–${LEASE_TERM_MAX_MONTHS} เดือน`,
        );
      }
    }
    const hasRentalPatch = Object.keys(rentalPatch).length > 0;

    if (!hasRenterPatch && !hasVehiclePatch && !hasRentalPatch) {
      return { ok: true, renterId: rental.renterId };
    }

    let vehicleIdsInOrder: string[] | undefined;

    await this.prisma.$transaction(async (tx) => {
      if (hasRenterPatch) {
        await tx.renter.update({
          where: { id: rental.renterId },
          data: data as Parameters<typeof this.prisma.renter.update>[0]['data'],
        });
      }
      if (hasRentalPatch) {
        await tx.rental.update({
          where: { id: rental.id },
          data: rentalPatch,
        });
      }
      if (hasVehiclePatch) {
        vehicleIdsInOrder = await this.syncVehiclesForRental(
          tx,
          rental.id,
          dto.vehicles!,
        );
      }
    });

    const effectiveStartedAt = rentalPatch.startedAt ?? rental.startedAt;
    const effectiveLeaseTermMonths =
      rentalPatch.leaseTermMonths ?? rental.leaseTermMonths;

    return {
      ok: true,
      renterId: rental.renterId,
      ...(vehicleIdsInOrder !== undefined ? { vehicleIdsInOrder } : {}),
      ...(hasRentalPatch
        ? {
            startedAt: effectiveStartedAt.toISOString(),
            leaseTermMonths: effectiveLeaseTermMonths,
            leaseExpectedEndAt: leaseExpectedEndAtIso(
              effectiveStartedAt,
              effectiveLeaseTermMonths,
            ),
          }
        : {}),
    };
  }

  async addPhotosToVehicle(
    roomId: string,
    rentalId: string,
    vehicleId: string,
    files: Express.Multer.File[],
  ) {
    if (!files?.length) {
      return { ok: true, added: 0 };
    }

    const vehicle = await this.prisma.vehicle.findFirst({
      where: {
        id: vehicleId,
        rental: { id: rentalId, roomId, endedAt: null },
      },
      include: { _count: { select: { photos: true } } },
    });
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    const existing = vehicle._count.photos;
    if (existing + files.length > MAX_VEHICLE_PHOTOS) {
      throw new BadRequestException(
        `อัปโหลดรูปรถได้สูงสุด ${MAX_VEHICLE_PHOTOS} รูปต่อคัน (มีอยู่ ${existing} รูป)`,
      );
    }

    const stored = await this.saveUploads(
      files,
      path.join('uploads', 'vehicles', vehicle.id),
    );
    await this.prisma.vehiclePhoto.createMany({
      data: stored.map((filePath) => ({ vehicleId, filePath })),
    });

    return { ok: true, added: stored.length };
  }

  async deleteVehiclePhoto(
    roomId: string,
    rentalId: string,
    vehicleId: string,
    photoId: string,
  ) {
    const photo = await this.prisma.vehiclePhoto.findFirst({
      where: {
        id: photoId,
        vehicleId,
        vehicle: { rental: { id: rentalId, roomId, endedAt: null } },
      },
    });
    if (!photo) {
      throw new NotFoundException('Photo not found');
    }
    await this.prisma.vehiclePhoto.delete({ where: { id: photoId } });
    await this.deleteStoredFile(photo.filePath);
    return { ok: true };
  }

  async addRenterDocuments(
    roomId: string,
    rentalId: string,
    files: Express.Multer.File[],
  ) {
    if (!files?.length) {
      return { ok: true, added: 0 };
    }

    const rental = await this.prisma.rental.findFirst({
      where: { id: rentalId, roomId, endedAt: null },
      include: {
        renter: { include: { _count: { select: { documents: true } } } },
      },
    });
    if (!rental) {
      throw new NotFoundException('Rental not found');
    }

    const existing = rental.renter._count.documents;
    if (existing + files.length > MAX_RENTER_DOCUMENTS) {
      throw new BadRequestException(
        `แนบเอกสารได้สูงสุด ${MAX_RENTER_DOCUMENTS} รูป (มีอยู่ ${existing} รูป)`,
      );
    }

    const stored = await this.saveUploads(
      files,
      path.join('uploads', 'renters', rental.renterId, 'documents'),
    );
    await this.prisma.renterDocument.createMany({
      data: stored.map((filePath) => ({ renterId: rental.renterId, filePath })),
    });

    return { ok: true, added: stored.length };
  }

  async deleteRenterDocument(
    roomId: string,
    rentalId: string,
    documentId: string,
  ) {
    const doc = await this.prisma.renterDocument.findFirst({
      where: {
        id: documentId,
        renter: { rentals: { some: { id: rentalId, roomId, endedAt: null } } },
      },
    });
    if (!doc) {
      throw new NotFoundException('Document not found');
    }
    await this.prisma.renterDocument.delete({ where: { id: documentId } });
    await this.deleteStoredFile(doc.filePath);
    return { ok: true };
  }

  /** Same order as `items` after dropping rows with empty plates — use to attach uploads. */
  private async syncVehiclesForRental(
    tx: PrismaTransactionClient,
    rentalId: string,
    items: RentalVehicleUpsertDto[],
  ): Promise<string[]> {
    const normalized = items
      .map((i) => ({
        id: i.id,
        type: i.type,
        plateNumber: i.plateNumber.trim(),
        details: i.vehicleDetails?.trim() || null,
        stickerNumber: i.stickerNumber?.trim() || null,
        remoteCode: i.remoteCode?.trim() || null,
      }))
      .filter((row) => row.plateNumber.length > 0);

    const idsInOrder: string[] = [];
    const existing = await tx.vehicle.findMany({ where: { rentalId } });
    const surviving = new Set<string>();

    for (const row of normalized) {
      const match =
        row.id &&
        existing.some((v) => v.id === row.id && v.rentalId === rentalId);
      if (match) {
        await tx.vehicle.update({
          where: { id: row.id },
          data: {
            type: row.type as VehicleType,
            plateNumber: row.plateNumber,
            details: row.details,
            stickerNumber: row.stickerNumber,
            remoteCode: row.remoteCode,
          },
        });
        surviving.add(row.id!);
        idsInOrder.push(row.id!);
      } else {
        const created = await tx.vehicle.create({
          data: {
            rentalId,
            type: row.type as VehicleType,
            plateNumber: row.plateNumber,
            details: row.details,
            stickerNumber: row.stickerNumber,
            remoteCode: row.remoteCode,
          },
        });
        surviving.add(created.id);
        idsInOrder.push(created.id);
      }
    }

    const toRemove = existing.filter((e) => !surviving.has(e.id));
    for (const v of toRemove) {
      await tx.vehicle.delete({ where: { id: v.id } });
    }

    return idsInOrder;
  }

  async endRental(roomId: string, rentalId: string) {
    const rental = await this.prisma.rental.findFirst({
      where: { id: rentalId, roomId, endedAt: null },
    });
    if (!rental) {
      throw new NotFoundException('Rental not found');
    }
    await this.prisma.rental.update({
      where: { id: rentalId },
      data: { endedAt: new Date() },
    });
    await this.syncRoomOccupancy(roomId);
    return { ok: true };
  }

  private async syncRoomOccupancy(roomId: string) {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      select: { status: true },
    });
    if (!room) return;

    const active = await this.prisma.rental.count({
      where: { roomId, endedAt: null },
    });

    let nextStatus: RoomStatus;
    if (active === 0) {
      nextStatus = 'vacant';
    } else if (room.status === 'occupied_warn') {
      nextStatus = 'occupied_warn';
    } else {
      nextStatus = 'occupied';
    }

    await this.prisma.room.update({
      where: { id: roomId },
      data: { status: nextStatus },
    });
  }

  async updateRoom(id: string, dto: UpdateRoomDto) {
    await this.ensureRoom(id);

    if (dto.status !== undefined) {
      const active = await this.prisma.rental.count({
        where: { roomId: id, endedAt: null },
      });
      if (dto.status === 'vacant' && active > 0) {
        throw new BadRequestException(
          'ห้องยังมีผู้เข้าพัก — ปิดสัญญาก่อนจึงจะตั้งเป็นห้องว่างได้',
        );
      }
      if (
        (dto.status === 'occupied' || dto.status === 'occupied_warn') &&
        active === 0
      ) {
        throw new BadRequestException(
          'ห้องว่าง — ตั้งสถานะมีผู้เข้าพักหรือต้องติดตามไม่ได้',
        );
      }
    }

    const updated = await this.prisma.room.update({
      where: { id },
      data: {
        rentCycle: dto.rentCycle,
        priceBaht: dto.priceBaht,
        status: dto.status,
      },
      select: {
        id: true,
        rentCycle: true,
        priceBaht: true,
        status: true,
      },
    });
    return updated;
  }

  async createRental(
    roomId: string,
    dto: CreateRentalDto,
    files: {
      idCardImages?: Express.Multer.File[];
      vehicle1Images?: Express.Multer.File[];
    },
  ) {
    const room = await this.ensureRoom(roomId);

    const activeCount = await this.prisma.rental.count({
      where: { roomId, endedAt: null },
    });
    if (activeCount >= MAX_ACTIVE_RENTALS_PER_ROOM) {
      throw new BadRequestException(
        `ห้องนี้มีผู้เข้าพักครบแล้ว (สูงสุด ${MAX_ACTIVE_RENTALS_PER_ROOM} คน)`,
      );
    }

    const renter = await this.prisma.renter.create({
      data: {
        title: dto.title as TitleTh,
        firstName: dto.firstName,
        lastName: dto.lastName,
        nickname: dto.nickname || null,
        phone: dto.phone,
        nationalId: dto.nationalId,
        birthDay: dto.birthDay,
        birthMonth: dto.birthMonth,
        birthYear: dto.birthYear,
        nationality: dto.nationality?.trim() || 'ไม่ระบุ',
        addressLine: dto.addressLine,
        subdistrict: dto.subdistrict,
        district: dto.district,
        province: dto.province,
        postalCode: dto.postalCode,
      },
    });

    const startedAt = parseRentalStartedAt(dto.startedAt);
    let leaseTermMonths = 12;
    if (dto.leaseTermMonths !== undefined) {
      try {
        leaseTermMonths = parseLeaseTermMonthsOptional(dto.leaseTermMonths);
      } catch {
        throw new BadRequestException(
          `ระยะสัญญาเช่าต้องเป็นจำนวนเต็ม ${LEASE_TERM_MIN_MONTHS}–${LEASE_TERM_MAX_MONTHS} เดือน`,
        );
      }
    }

    const rental = await this.prisma.rental.create({
      data: {
        roomId: room.id,
        renterId: renter.id,
        startedAt,
        leaseTermMonths,
      },
    });

    const parsedVehicles = this.parseVehicles(dto);
    for (let i = 0; i < parsedVehicles.length; i++) {
      const v = parsedVehicles[i];
      const vehicle = await this.prisma.vehicle.create({
        data: {
          rentalId: rental.id,
          type: v.type as VehicleType,
          plateNumber: v.plateNumber,
          details: v.vehicleDetails || null,
          stickerNumber: v.stickerNumber || null,
          remoteCode: v.remoteCode || null,
        },
      });

      // Backward-compatible upload handling: keep existing vehicle1Images for first vehicle.
      const vehiclePhotos = i === 0 ? (files.vehicle1Images ?? []) : [];
      if (vehiclePhotos.length) {
        const stored = await this.saveUploads(
          vehiclePhotos,
          path.join('uploads', 'vehicles', vehicle.id),
        );
        await this.prisma.vehiclePhoto.createMany({
          data: stored.map((filePath) => ({ vehicleId: vehicle.id, filePath })),
        });
      }
    }

    const idCardImages = files.idCardImages ?? [];
    if (idCardImages.length) {
      const stored = await this.saveUploads(
        idCardImages,
        path.join('uploads', 'renters', renter.id, 'documents'),
      );
      await this.prisma.renterDocument.createMany({
        data: stored.map((filePath) => ({ renterId: renter.id, filePath })),
      });
    }

    await this.syncRoomOccupancy(room.id);

    return {
      rentalId: rental.id,
      renterId: renter.id,
    };
  }

  private async ensureRoom(id: string) {
    const room = await this.prisma.room.findUnique({ where: { id } });
    if (!room) throw new NotFoundException('Room not found');
    return room;
  }

  private parseVehicles(dto: CreateRentalDto): {
    type: VehicleType;
    plateNumber: string;
    vehicleDetails?: string;
    stickerNumber?: string;
    remoteCode?: string;
  }[] {
    if (dto.vehiclesJson?.trim()) {
      try {
        const parsed = JSON.parse(dto.vehiclesJson) as Array<{
          type?: VehicleType;
          plateNumber?: string;
          vehicleDetails?: string;
          stickerNumber?: string;
          remoteCode?: string;
        }>;
        return parsed
          .filter((v) => v.type && v.plateNumber?.trim())
          .map((v) => ({
            type: v.type as VehicleType,
            plateNumber: v.plateNumber!.trim(),
            vehicleDetails: v.vehicleDetails?.trim(),
            stickerNumber: v.stickerNumber?.trim(),
            remoteCode: v.remoteCode?.trim(),
          }));
      } catch {
        return [];
      }
    }

    // Backward compatibility with single vehicle fields
    if (dto.vehicle1Type && dto.plateNumber?.trim()) {
      return [
        {
          type: dto.vehicle1Type as VehicleType,
          plateNumber: dto.plateNumber.trim(),
          vehicleDetails: dto.vehicleDetails?.trim(),
          stickerNumber: dto.stickerNumber?.trim(),
          remoteCode: dto.remoteCode?.trim(),
        },
      ];
    }
    return [];
  }

  private resolveUploadAbs(filePath: string): string {
    return path.isAbsolute(filePath)
      ? filePath
      : path.join(process.cwd(), filePath);
  }

  private async deleteStoredFile(filePath: string): Promise<void> {
    try {
      await fs.unlink(this.resolveUploadAbs(filePath));
    } catch {
      // ไฟล์อาจหายหลัง redeploy — ลบแถวในฐานข้อมูลแล้วถือว่าพอ
    }
  }

  private async saveUploads(files: Express.Multer.File[], relativeDir: string) {
    const baseDir = path.join(process.cwd(), relativeDir);
    await fs.mkdir(baseDir, { recursive: true });
    const storedPaths: string[] = [];

    for (const f of files) {
      // Multer memory storage not configured; FileFieldsInterceptor uses disk? In Nest default it is memory.
      // We support both: if `path` exists -> keep it; else write buffer.
      const safeName = `${Date.now()}-${Math.random().toString(16).slice(2)}-${(f.originalname ?? 'file')
        .replaceAll('\\', '_')
        .replaceAll('/', '_')}`;
      const outRel = path.join(relativeDir, safeName);
      const outAbs = path.join(process.cwd(), outRel);

      if ((f as any).path) {
        // If already stored on disk by multer config, just reference it.
        storedPaths.push((f as any).path);
      } else if (f.buffer) {
        await fs.writeFile(outAbs, f.buffer);
        storedPaths.push(outRel);
      }
    }

    return storedPaths;
  }
}
