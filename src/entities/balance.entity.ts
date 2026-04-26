import { Entity, Column, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity()
export class Balance {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  employeeId!: string;

  @Column()
  locationId!: string;

  @Column('decimal', { precision: 5, scale: 2 })
  availableDays!: number;

  @UpdateDateColumn()
  lastSyncedAt!: Date;
}