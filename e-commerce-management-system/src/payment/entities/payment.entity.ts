import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
  OneToOne,
} from 'typeorm';
import { Bills } from '../../bills/entities/bills.entity.js';
import type { Relation } from 'typeorm';

@Entity('payments')
export class Payment {

  @PrimaryGeneratedColumn()
  paymentId: number;

  @Column({ type: 'decimal',
    precision: 10, scale: 2 })
    amount: number;

  @Column({ length: 50 })
    provider: string;

  @Column({ 
    // unique: true, 
    nullable: true })
    providerReference: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: 'Pending',
  })
  status: string;


  @Column({ type: 'timestamp', nullable: true })
  paidDate: Date | null;

  

  @OneToOne(() => Bills, (bill) => bill.payment, {
    nullable: false,
    onDelete: 'CASCADE'
  })
  @JoinColumn({ name: 'billId' })
  bill: Relation<Bills>;

  @CreateDateColumn({
    name: "paidAt"
  })
  createdDate: Date;

  @UpdateDateColumn()
   updatedDate: Date;
   
@DeleteDateColumn({ 
    nullable: true })
  deletedDate: Date;
}