
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Payment } from './entities/payment.entity.js';
import { Bills } from '../bills/entities/bills.entity.js';

import { CreatePaymentDto } from './dto/create-payment.dto.js';
import { UpdatePaymentDto } from './dto/update-payment.dto.js';

@Injectable()
export class PaymentService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,

    @InjectRepository(Bills)
    private readonly billRepo: Repository<Bills>,
  ) {}

  async createPayment(payment: CreatePaymentDto) {
    const bill = await this.billRepo.findOne({
      where: {
        billId: payment.billId,
      },
    });

    if (!bill) {
      throw new NotFoundException(
        `Bill with id ${payment.billId} not found`,
      );
    }

    if (bill.paymentStatus === 'Paid') {
      throw new BadRequestException(
        'This bill has already been paid',
      );
    }

    try {
      const newPayment = this.paymentRepo.create({
        amount: Number(bill.total),
        provider: payment.provider,
        providerReference: payment.providerReference,
        bill: bill,
        status: 'Pending',
        paidDate: null,
      });

      const savedPayment = await this.paymentRepo.save(newPayment);

      return {
        message: 'Payment created successfully',
        data: savedPayment,
      };
    } catch (error) {
      throw new BadRequestException(
        'Payment failed to create',
      );
    }
  }

  async confirmPayment(paymentId: number) {
    return this.paymentRepo.manager.transaction(
      async (manager) => {
        const paymentRepo = manager.getRepository(Payment);
        const billRepo = manager.getRepository(Bills);

        const payment = await paymentRepo.findOne({
          where: { paymentId },
          relations: {
            bill: true,
          },
          lock: {
            mode: 'pessimistic_write',
          },
        });

        if (!payment) {
          throw new NotFoundException(
            `Payment with id ${paymentId} not found`,
          );
        }

        if (payment.status === 'Successful') {
          throw new BadRequestException(
            'Payment has already been completed',
          );
        }

        if (
          payment.status === 'Failed' ||
          payment.status === 'Cancelled'
        ) {
          throw new BadRequestException(
            'Cannot confirm a failed or cancelled payment',
          );
        }

        const bill = await billRepo.findOne({
          where: {
            billId: payment.bill.billId,
          },
          lock: {
            mode: 'pessimistic_write',
          },
        });

        if (!bill) {
          throw new NotFoundException(
            'Related bill not found',
          );
        }

        if (bill.paymentStatus === 'Paid') {
          throw new BadRequestException(
            'This bill has already been paid',
          );
        }

        if (Number(payment.amount) !== Number(bill.total)) {
          throw new BadRequestException(
            'Payment amount does not match bill total',
          );
        }

        const paidDate = new Date();

        payment.status = 'Successful';
        payment.paidDate = paidDate;

        await paymentRepo.save(payment);

        bill.paymentStatus = 'Paid';
        bill.paidAt = paidDate;

        await billRepo.save(bill);

        return {
          message: 'Payment completed successfully!',
          payment,
          bill,
        };
      },
    );
  }

  async failPayment(paymentId: number) {
    const payment = await this.paymentRepo.findOne({
      where: { paymentId },
    });

    if (!payment) {
      throw new NotFoundException(
        `Payment with id ${paymentId} not found`,
      );
    }

    if (payment.status !== 'Pending') {
      throw new BadRequestException(
        'Only pending payments can be marked as failed',
      );
    }

    payment.status = 'Failed';
    payment.paidDate = null;

    const updatedPayment = await this.paymentRepo.save(payment);

    return {
      message: 'Payment marked as failed',
      data: updatedPayment,
    };
  }

  async cancelPayment(paymentId: number) {
    const payment = await this.paymentRepo.findOne({
      where: { paymentId },
    });

    if (!payment) {
      throw new NotFoundException(
        `Payment with id ${paymentId} not found`,
      );
    }

    if (payment.status !== 'Pending') {
      throw new BadRequestException(
        'Only pending payments can be cancelled',
      );
    }

    payment.status = 'Cancelled';

    const updatedPayment = await this.paymentRepo.save(payment);

    return {
      message: 'Payment cancelled successfully',
      data: updatedPayment,
    };
  }

  async getAllPayments() {
    return this.paymentRepo.find({
      relations: {
        bill: true,
      },
      order: {
        createdDate: 'DESC',
      },
    });
  }

  async getPaymentById(id: number) {
    const payment = await this.paymentRepo.findOne({
      where: {
        paymentId: id,
      },
      relations: {
        bill: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(
        `Payment with id ${id} not found`,
      );
    }

    return payment;
  }

  async updatePayment(id: number, payment: UpdatePaymentDto) {
    const existingPayment = await this.paymentRepo.findOne({
      where: {
        paymentId: id,
      },
    });

    if (!existingPayment) {
      throw new NotFoundException(
        `Payment with id ${id} not found`,
      );
    }

    if (existingPayment.status !== 'Pending') {
      throw new BadRequestException(
        'Only pending payments can be updated',
      );
    }

    try {
      Object.assign(existingPayment, payment);

      const updatedPayment = await this.paymentRepo.save(
        existingPayment,
      );

      return {
        message: `Payment with id ${id} updated successfully`,
        data: updatedPayment,
      };
    } catch (error) {
      throw new BadRequestException(
        'Payment failed to update',
      );
    }
  }

  async deletePaymentById(id: number): Promise<string> {
    const payment = await this.paymentRepo.findOne({
      where: { paymentId: id },
    });

    if (!payment) {
      throw new NotFoundException(
        `Payment with id ${id} not found`,
      );
    }

    if (payment.status === 'Successful') {
      throw new BadRequestException(
        'Successful payment records cannot be deleted',
      );
    }

    await this.paymentRepo.delete(id);

    return `Payment with id ${id} deleted successfully`;
  }

  async deletePaymentByIdSoft(id: number): Promise<string> {
    const payment = await this.paymentRepo.findOne({
      where: { paymentId: id },
    });

    if (!payment) {
      throw new NotFoundException(
        `Payment with id ${id} not found`,
      );
    }

    if (payment.status === 'Successful') {
      throw new BadRequestException(
        'Successful payment records cannot be deleted',
      );
    }

    await this.paymentRepo.softDelete(id);

    return `Payment with id ${id} soft deleted successfully`;
  }
}
