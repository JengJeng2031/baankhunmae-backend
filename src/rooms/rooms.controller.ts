import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  FileFieldsInterceptor,
  FilesInterceptor,
} from '@nestjs/platform-express';
import type { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateRentalDto } from './dto/createRental.dto';
import { CreateRoomInventoryItemDto } from './dto/create-room-inventory-item.dto';
import { UpdateLeaseMetersDto } from './dto/update-lease-meters.dto';
import { UpdateRenterDto } from './dto/update-renter.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { UpdateRoomInventoryItemDto } from './dto/update-room-inventory-item.dto';
import { RoomsService } from './rooms.service';

@UseGuards(JwtAuthGuard)
@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly rooms: RoomsService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Grouped by floor — must stay above `:id` so it is never treated as a room id.
   */
  @Get('floors')
  floorPlan() {
    return this.rooms.getFloorPlan();
  }

  @Get(':id/rentals/:rentalId')
  rentalDetail(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
  ) {
    return this.rooms.getActiveRentalDetail(roomId, rentalId);
  }

  @Patch(':id/rentals/:rentalId/lease-meters')
  async updateLeaseMeters(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @Body() body: UpdateLeaseMetersDto,
    @Req() req: Request,
  ) {
    const result = await this.rooms.updateLeaseMeters(roomId, rentalId, body);
    if (
      body.waterMeterOnMoveIn !== undefined ||
      body.electricMeterOnMoveIn !== undefined
    ) {
      await this.audit.record(req.user, {
        action: 'LEASE_METERS_UPDATE',
        entityType: 'Rental',
        entityId: rentalId,
        summaryTh: 'อัปเดตเลขมิเตอร์น้ำ–ไฟ (ตอนเข้าอยู่)',
        meta: { roomId },
      });
    }
    return result;
  }

  @Post(':id/rentals/:rentalId/lease-documents')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'invoice', maxCount: 1 },
      { name: 'moveInReceipt', maxCount: 1 },
      { name: 'depositReceipt', maxCount: 1 },
      { name: 'paymentReceipt', maxCount: 1 },
    ]),
  )
  async uploadLeaseDocuments(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @UploadedFiles()
    files: {
      invoice?: Express.Multer.File[];
      moveInReceipt?: Express.Multer.File[];
      depositReceipt?: Express.Multer.File[];
      paymentReceipt?: Express.Multer.File[];
    },
    @Req() req: Request,
  ) {
    const result = await this.rooms.uploadLeaseDocuments(
      roomId,
      rentalId,
      files ?? {},
    );
    if ((result.updated ?? 0) > 0) {
      await this.audit.record(req.user, {
        action: 'LEASE_DOCUMENTS_UPLOAD',
        entityType: 'Rental',
        entityId: rentalId,
        summaryTh: 'อัปโหลดเอกสารสัญญาเช่า (ใบแจ้งหนี้/ใบเสร็จ)',
        meta: { roomId, updated: result.updated ?? 0 },
      });
    }
    return result;
  }

  @Post(':id/inventory')
  async createInventoryItem(
    @Param('id') roomId: string,
    @Body() body: CreateRoomInventoryItemDto,
    @Req() req: Request,
  ) {
    const row = await this.rooms.createInventoryItem(roomId, body);
    await this.audit.record(req.user, {
      action: 'ROOM_INVENTORY_CREATE',
      entityType: 'Room',
      entityId: roomId,
      summaryTh: 'เพิ่มรายการทรัพย์สินในห้อง',
      meta: { itemId: row.id },
    });
    return row;
  }

  @Patch(':id/inventory/:itemId')
  async updateInventoryItem(
    @Param('id') roomId: string,
    @Param('itemId') itemId: string,
    @Body() body: UpdateRoomInventoryItemDto,
    @Req() req: Request,
  ) {
    const row = await this.rooms.updateInventoryItem(roomId, itemId, body);
    await this.audit.record(req.user, {
      action: 'ROOM_INVENTORY_UPDATE',
      entityType: 'Room',
      entityId: roomId,
      summaryTh: 'แก้ไขรายการทรัพย์สินในห้อง',
      meta: { itemId },
    });
    return row;
  }

  @Delete(':id/inventory/:itemId')
  async deleteInventoryItem(
    @Param('id') roomId: string,
    @Param('itemId') itemId: string,
    @Req() req: Request,
  ) {
    const result = await this.rooms.deleteInventoryItem(roomId, itemId);
    await this.audit.record(req.user, {
      action: 'ROOM_INVENTORY_DELETE',
      entityType: 'Room',
      entityId: roomId,
      summaryTh: 'ลบรายการทรัพย์สินในห้อง',
      meta: { itemId },
    });
    return result;
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.rooms.findOne(id);
  }

  @Patch(':id/rentals/:rentalId/renter')
  async updateRenter(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @Body() body: UpdateRenterDto,
    @Req() req: Request,
  ) {
    const result = await this.rooms.updateRenterForRental(
      roomId,
      rentalId,
      body,
    );
    await this.audit.record(req.user, {
      action: 'RENTER_UPDATE',
      entityType: 'Rental',
      entityId: rentalId,
      summaryTh:
        'แก้ไขข้อมูลผู้เข้าพัก / ยานพาหนะ (ไม่บันทึกรายละเอียดส่วนบุคคลในประวัติ)',
      meta: { roomId },
    });
    return result;
  }

  @Post(':id/rentals/:rentalId/vehicles/:vehicleId/photos')
  @UseInterceptors(FilesInterceptor('files', 10))
  async addVehiclePhotos(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @Param('vehicleId') vehicleId: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Req() req: Request,
  ) {
    const result = await this.rooms.addPhotosToVehicle(
      roomId,
      rentalId,
      vehicleId,
      files ?? [],
    );
    await this.audit.record(req.user, {
      action: 'VEHICLE_PHOTOS_ADD',
      entityType: 'Vehicle',
      entityId: vehicleId,
      summaryTh: 'อัปโหลดรูปยานพาหนะ',
      meta: { roomId, rentalId },
    });
    return result;
  }

  @Delete(':id/rentals/:rentalId/vehicles/:vehicleId/photos/:photoId')
  async deleteVehiclePhoto(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @Param('vehicleId') vehicleId: string,
    @Param('photoId') photoId: string,
    @Req() req: Request,
  ) {
    const result = await this.rooms.deleteVehiclePhoto(
      roomId,
      rentalId,
      vehicleId,
      photoId,
    );
    await this.audit.record(req.user, {
      action: 'VEHICLE_PHOTO_DELETE',
      entityType: 'VehiclePhoto',
      entityId: photoId,
      summaryTh: 'ลบรูปยานพาหนะ',
      meta: { roomId, rentalId, vehicleId },
    });
    return result;
  }

  @Post(':id/rentals/:rentalId/renter/documents')
  @UseInterceptors(FilesInterceptor('files', 10))
  async addRenterDocuments(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Req() req: Request,
  ) {
    const result = await this.rooms.addRenterDocuments(
      roomId,
      rentalId,
      files ?? [],
    );
    await this.audit.record(req.user, {
      action: 'RENTER_DOCUMENTS_ADD',
      entityType: 'Rental',
      entityId: rentalId,
      summaryTh: 'อัปโหลดเอกสารผู้เช่า',
      meta: { roomId },
    });
    return result;
  }

  @Delete(':id/rentals/:rentalId/renter/documents/:documentId')
  async deleteRenterDocument(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @Param('documentId') documentId: string,
    @Req() req: Request,
  ) {
    const result = await this.rooms.deleteRenterDocument(
      roomId,
      rentalId,
      documentId,
    );
    await this.audit.record(req.user, {
      action: 'RENTER_DOCUMENT_DELETE',
      entityType: 'RenterDocument',
      entityId: documentId,
      summaryTh: 'ลบเอกสารผู้เช่า',
      meta: { roomId, rentalId },
    });
    return result;
  }

  @Delete(':id/rentals/:rentalId')
  async endRental(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @Req() req: Request,
  ) {
    const result = await this.rooms.endRental(roomId, rentalId);
    await this.audit.record(req.user, {
      action: 'RENTAL_END',
      entityType: 'Rental',
      entityId: rentalId,
      summaryTh: 'ปิดสัญญาเช่า (สิ้นสุดการอยู่)',
      meta: { roomId },
    });
    return result;
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() body: UpdateRoomDto,
    @Req() req: Request,
  ) {
    const updated = await this.rooms.updateRoom(id, body);
    const statusNote =
      body.status !== undefined ? ` สถานะ=${updated.status}` : '';
    await this.audit.record(req.user, {
      action: 'ROOM_UPDATE',
      entityType: 'Room',
      entityId: id,
      summaryTh: `แก้ไขข้อมูลห้อง${statusNote} (รหัสห้องระบบ: ${id.slice(0, 10)}…)`,
      meta: {
        rentCycle: updated.rentCycle,
        priceBaht: updated.priceBaht,
        status: updated.status,
      },
    });
    return updated;
  }

  @Post(':id/rentals')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'idCardImages', maxCount: 10 },
      { name: 'vehicle1Images', maxCount: 10 },
    ]),
  )
  async createRental(
    @Param('id') roomId: string,
    @Body() body: CreateRentalDto,
    @UploadedFiles()
    files: {
      idCardImages?: Express.Multer.File[];
      vehicle1Images?: Express.Multer.File[];
    },
    @Req() req: Request,
  ) {
    const result = await this.rooms.createRental(roomId, body, files);
    await this.audit.record(req.user, {
      action: 'RENTAL_CREATE',
      entityType: 'Rental',
      entityId: result.rentalId,
      summaryTh:
        'บันทึกผู้เข้าพัก / สัญญาเช่าใหม่ (ไม่บันทึกชื่อหรือเลขบัตรในประวัติ)',
      meta: { roomId },
    });
    return result;
  }
}
