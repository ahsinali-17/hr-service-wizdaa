import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

export enum RequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity()
export class TimeOffRequest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  employeeId!: string;

  @Column()
  locationId!: string;

  @Column('decimal', { precision: 5, scale: 2 })
  requestedDays!: number;

  @Column({ type: 'varchar', default: RequestStatus.PENDING })
  status!: RequestStatus;

  @CreateDateColumn()
  createdAt!: Date;
}