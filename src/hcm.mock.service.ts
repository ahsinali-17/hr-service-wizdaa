import { Injectable, HttpException, HttpStatus } from '@nestjs/common';

@Injectable()
export class HcmMockService {
  // Simulates a real-time API call to Workday/SAP
  async validateBalance(employeeId: string, locationId: string, requestedDays: number): Promise<boolean> {
    // Simulate network latency (200ms)
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Mock logic: Assume employee 'EMP123' has exactly 10 days in the HCM.
    const actualHcmBalance = 10.0; 

    if (requestedDays > actualHcmBalance) {
      throw new HttpException('Insufficient balance in HCM Source of Truth', HttpStatus.UNPROCESSABLE_ENTITY);
    }

    if (Math.random() > 0.95) {
      throw new HttpException('HCM System Unavailable', HttpStatus.SERVICE_UNAVAILABLE);
    }

    return true;
  }
}