import { Controller, Post, Body } from '@nestjs/common';
import { TimeOffService } from './time-off.service';

@Controller('time-off')
export class TimeOffController {
  constructor(private readonly timeOffService: TimeOffService) {}

  @Post('request')
  async requestTimeOff(
    @Body('employeeId') employeeId: string,
    @Body('locationId') locationId: string,
    @Body('requestedDays') requestedDays: number,
  ) {
    return await this.timeOffService.submitRequest(employeeId, locationId, requestedDays);
  }

  @Post('batch-sync')
  async syncBalances(@Body('data') data: any[]) {
    return await this.timeOffService.syncBatchBalances(data);
  }
}