import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Balance } from './entities/balance.entity';
import { TimeOffRequest } from './entities/time-off-request.entity';
import { TimeOffController } from './time-off/time-off.controller';
import { TimeOffService } from './time-off/time-off.service';
import { HcmMockService } from './hcm.mock.service';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database: 'database.sqlite',
      entities: [Balance, TimeOffRequest],
      synchronize: true, // Auto-creates tables (for dev only)
    }),
    TypeOrmModule.forFeature([Balance, TimeOffRequest]),
  ],
  controllers: [TimeOffController],
  providers: [TimeOffService, HcmMockService],
})
export class AppModule {}