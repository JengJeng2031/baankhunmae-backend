import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { InternalFilesController } from './internal-files.controller';

@Module({
  imports: [AuthModule],
  controllers: [InternalFilesController],
})
export class InternalFilesModule {}
