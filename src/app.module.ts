import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AdminsModule } from './admins/admins.module';
import { AuthModule } from './auth/auth.module';
import { InternalFilesModule } from './internal-files/internal-files.module';
import { PrismaModule } from './prisma/prisma.module';
import { ReportsModule } from './reports/reports.module';
import { RoomsModule } from './rooms/rooms.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    AdminsModule,
    RoomsModule,
    ReportsModule,
    InternalFilesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
