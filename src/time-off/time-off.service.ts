import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Balance } from '../entities/balance.entity';
import { TimeOffRequest, RequestStatus } from '../entities/time-off-request.entity';
import { HcmMockService } from '../hcm.mock.service';

@Injectable()
export class TimeOffService {
  constructor(
    @InjectRepository(Balance)
    private balanceRepo: Repository<Balance>,
    private hcmService: HcmMockService,
    private dataSource: DataSource,
  ) {}

  async submitRequest(employeeId: string, locationId: string, requestedDays: number) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Check local cache (Removed pessimistic_write lock for SQLite compatibility)
      let localBalance = await queryRunner.manager.findOne(Balance, {
        where: { employeeId, locationId }
      });

      // If user doesn't exist locally, create a default record for testing
      if (!localBalance) {
        localBalance = queryRunner.manager.create(Balance, { employeeId, locationId, availableDays: 10 });
        await queryRunner.manager.save(localBalance);
      }

      if (localBalance.availableDays < requestedDays) {
        throw new HttpException('Insufficient local balance', HttpStatus.BAD_REQUEST);
      }

      // 2. Verify with Source of Truth (HCM) BEFORE committing
      await this.hcmService.validateBalance(employeeId, locationId, requestedDays);

      // 3. Commit: Deduct balance and save request
      localBalance.availableDays -= requestedDays;
      await queryRunner.manager.save(localBalance);

      const request = queryRunner.manager.create(TimeOffRequest, {
        employeeId,
        locationId,
        requestedDays,
        status: RequestStatus.APPROVED,
      });
      const savedRequest = await queryRunner.manager.save(request);

      await queryRunner.commitTransaction();
      return savedRequest;

    } catch (error) {
      await queryRunner.rollbackTransaction();
      
      // TypeScript Fix: Check the type of the error before accessing its properties
      if (error instanceof HttpException) {
        // If it's an HTTP exception we threw (like 400 or 422), pass it right through
        throw error;
      }
      
      // If it's a standard system Error, grab the message safely
      const errorMessage = error instanceof Error ? error.message : 'Transaction failed';
      throw new HttpException(errorMessage, HttpStatus.INTERNAL_SERVER_ERROR);
      
    } finally {
      await queryRunner.release();
    }
  }

  // Batch endpoint to receive corpus updates from HCM (e.g., work anniversary)
  async syncBatchBalances(batchData: { employeeId: string; locationId: string; availableDays: number }[]) {
    // In a real app, this would process in chunks. 
    for (const data of batchData) {
      let balance = await this.balanceRepo.findOne({ where: { employeeId: data.employeeId, locationId: data.locationId } });
      if (balance) {
        balance.availableDays = data.availableDays;
        balance.lastSyncedAt = new Date();
      } else {
        balance = this.balanceRepo.create(data);
      }
      await this.balanceRepo.save(balance);
    }
    return { status: 'success', updatedRecords: batchData.length };
  }
}