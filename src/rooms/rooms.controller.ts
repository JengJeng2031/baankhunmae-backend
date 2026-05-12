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
import { UpdateRenterDto } from './dto/update-renter.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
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
    await this.audit.record(req.user, {
      action: 'ROOM_UPDATE',
      entityType: 'Room',
      entityId: id,
      summaryTh: `แก้ไขค่าเช่า / รอบชำระ (รหัสห้องระบบ: ${id.slice(0, 10)}…)`,
      meta: {
        rentCycle: updated.rentCycle,
        priceBaht: updated.priceBaht,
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
