import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import {
  FileFieldsInterceptor,
  FilesInterceptor,
} from '@nestjs/platform-express';
import { RoomsService } from './rooms.service';
import { UpdateRoomDto } from './dto/update-room.dto';
import { CreateRentalDto } from './dto/createRental.dto';
import { UpdateRenterDto } from './dto/update-renter.dto';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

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
  updateRenter(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @Body() body: UpdateRenterDto,
  ) {
    return this.rooms.updateRenterForRental(roomId, rentalId, body);
  }

  @Post(':id/rentals/:rentalId/vehicles/:vehicleId/photos')
  @UseInterceptors(FilesInterceptor('files', 10))
  addVehiclePhotos(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
    @Param('vehicleId') vehicleId: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.rooms.addPhotosToVehicle(
      roomId,
      rentalId,
      vehicleId,
      files ?? [],
    );
  }

  @Delete(':id/rentals/:rentalId')
  endRental(
    @Param('id') roomId: string,
    @Param('rentalId') rentalId: string,
  ) {
    return this.rooms.endRental(roomId, rentalId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: UpdateRoomDto) {
    return this.rooms.updateRoom(id, body);
  }

  @Post(':id/rentals')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'idCardImages', maxCount: 10 },
      { name: 'vehicle1Images', maxCount: 10 },
    ]),
  )
  createRental(
    @Param('id') roomId: string,
    @Body() body: CreateRentalDto,
    @UploadedFiles()
    files: {
      idCardImages?: Express.Multer.File[];
      vehicle1Images?: Express.Multer.File[];
    },
  ) {
    return this.rooms.createRental(roomId, body, files);
  }
}
