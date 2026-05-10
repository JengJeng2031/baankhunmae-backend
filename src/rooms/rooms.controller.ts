import { Controller, Get, Param } from '@nestjs/common';
import { RoomsService } from './rooms.service';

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

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.rooms.findOne(id);
  }
}
