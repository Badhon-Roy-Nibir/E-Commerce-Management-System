
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { OrderItems } from '../orderitems/entities/orderitems.entity.js';
import { Products } from '../products/entities/products.entity.js';
import { Users } from '../users/entities/users.entity.js';

import { CreateOrderDto } from './dtos/create-order.dto.js';
import { PartialUpdateOrderdto } from './dtos/partial-update-order.dto.js';

import { Orders } from './entities/order.entity.js';

import { BillsService } from '../bills/bills.service.js';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Orders)
    private readonly ordersRepo: Repository<Orders>,

    @InjectRepository(OrderItems)
    private readonly orderItemsRepo: Repository<OrderItems>,

    @InjectRepository(Products)
    private readonly productsRepo: Repository<Products>,

    @InjectRepository(Users)
    private readonly usersRepo: Repository<Users>,

    private readonly billService: BillsService,
  ) {}

  // =====================================================
  // CREATE ORDER
  // =====================================================

  async createOrder(
    order: CreateOrderDto,
    userId: number,
  ): Promise<object> {
    try {
      const user = await this.usersRepo.findOne({
        where: {
          userId,
        },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      let subTotal = 0;

      const orderItems: OrderItems[] = [];

      for (const item of order.orderItems) {
        const product = await this.productsRepo.findOne({
          where: {
            productId: item.productId,
          },
        });

        if (!product) {
          throw new NotFoundException(
            `Product with ID ${item.productId} not found`,
          );
        }

        if (product.stockQuantity < item.quantity) {
          throw new BadRequestException(
            `Insufficient stock for ${product.name}`,
          );
        }

        const unitPrice = Number(product.price);
        const lineTotal = unitPrice * item.quantity;

        subTotal += lineTotal;

        const orderItem = this.orderItemsRepo.create({
          productName: product.name,
          quantity: item.quantity,
          unitPrice,
          lineTotal,
          product,
        });

        orderItems.push(orderItem);
      }

      const shippingFee = Number(order.shippingFee);
      const discount = Number(order.discount);

      const discountAmount = subTotal * (discount / 100);

      const total = subTotal + shippingFee - discountAmount;

      const newOrder = this.ordersRepo.create({
        shippingFee,
        discount,
        subTotal,
        Total: total,
        address: order.address,
        users: user,
      });

      const savedOrder = await this.ordersRepo.save(newOrder);

      for (const item of orderItems) {
        item.order = savedOrder;
      }

      await this.orderItemsRepo.save(orderItems);

      // Reduce product stock after creating the order.
      for (const item of orderItems) {
        const product = await this.productsRepo.findOne({
          where: {
            productId: item.product.productId,
          },
        });

        if (product) {
          product.stockQuantity -= item.quantity;
          await this.productsRepo.save(product);
        }
      }

      const bill = await this.billService.createBill({
        orderId: savedOrder.orderId,
        subtotal: subTotal,
        discount,
        shippingFee,
        tax: 0,
        paymentMethod: 'Cash on Delivery',
        paymentStatus: 'Pending',
        transactionId: 'PENDING',
      });

      const result = await this.getOrderById(
        savedOrder.orderId,
        userId,
        'Customer',
      );

      return {
        message: 'Order created successfully',
        data: result,
        bill,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      throw new BadRequestException('Order failed to create');
    }
  }

  // =====================================================
  // GET ALL ORDERS
  // =====================================================

  async getAllOrders(
    userId: number,
    role: string,
  ): Promise<object> {
    try {
      const query = this.ordersRepo
        .createQueryBuilder('order')
        .leftJoinAndSelect('order.orderItems', 'orderItem')
        .leftJoinAndSelect('orderItem.product', 'product')
        .leftJoin('order.users', 'users')
        .leftJoinAndSelect('order.bill', 'bill')
        .addSelect([
          'users.userId',
          'users.name',
          'users.email',
        ])
        .orderBy('order.orderId', 'DESC');

      // Customers can only see their own orders.
      if (role === 'Customer') {
        query.where('users.userId = :userId', {
          userId,
        });
      }

      const allOrders = await query.getMany();

      return {
        message: 'All orders retrieved successfully',
        count: allOrders.length,
        data: allOrders,
      };
    } catch {
      throw new BadRequestException(
        'Failed to retrieve orders',
      );
    }
  }

  // =====================================================
  // GET ORDER BY ID
  // =====================================================

  async getOrderById(
    id: number,
    userId: number,
    role: string,
  ): Promise<object> {
    try {
      const query = this.ordersRepo
        .createQueryBuilder('order')
        .leftJoinAndSelect('order.orderItems', 'orderItem')
        .leftJoinAndSelect('orderItem.product', 'product')
        .leftJoin('order.users', 'users')
        .leftJoinAndSelect('order.bill', 'bill')
        .addSelect([
          'users.userId',
          'users.name',
          'users.email',
        ])
        .where('order.orderId = :id', { id });

      if (role === 'Customer') {
        query.andWhere('users.userId = :userId', {
          userId,
        });
      }

      const order = await query.getOne();

      if (!order) {
        throw new NotFoundException(
          `Order with ID ${id} not found`,
        );
      }

      return {
        message: 'Order retrieved successfully',
        data: order,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      throw new BadRequestException(
        'Failed to retrieve order',
      );
    }
  }

  // =====================================================
  // UPDATE ORDER
  // =====================================================

  async PartiallyupdateOrder(
    id: number,
    order: PartialUpdateOrderdto,
    userId: number,
  ): Promise<object> {
    try {
      const existingOrder = await this.ordersRepo.findOne({
        where: {
          orderId: id,
          users: {
            userId,
          },
        },
        relations: {
          users: true,
        },
      });

      if (!existingOrder) {
        throw new NotFoundException(
          `Order with ID ${id} not found`,
        );
      }

      // Update order items when provided.
      if (order.orderItems !== undefined) {
        for (const itemData of order.orderItems) {
          const item = await this.orderItemsRepo.findOne({
            where: {
              orderItemId: itemData.orderItemId,
              order: {
                orderId: id,
              },
            },
            relations: {
              product: true,
            },
          });

          if (!item) {
            throw new NotFoundException(
              `Order item ${itemData.orderItemId} not found`,
            );
          }

          const product =
            itemData.productId !== undefined
              ? await this.productsRepo.findOne({
                  where: {
                    productId: itemData.productId,
                  },
                })
              : item.product;

          if (!product) {
            throw new NotFoundException('Product not found');
          }

          const quantity =
            itemData.quantity !== undefined
              ? itemData.quantity
              : item.quantity;

          if (quantity <= 0) {
            throw new BadRequestException(
              'Quantity must be greater than zero',
            );
          }

          const unitPrice = Number(product.price);

          item.product = product;
          item.productName = product.name;
          item.quantity = quantity;
          item.unitPrice = unitPrice;
          item.lineTotal = unitPrice * quantity;

          await this.orderItemsRepo.save(item);
        }
      }

      // Recalculate subtotal.
      const allOrderItems = await this.orderItemsRepo.find({
        where: {
          order: {
            orderId: id,
          },
        },
      });

      const subTotal = allOrderItems.reduce(
        (sum, item) => sum + Number(item.lineTotal),
        0,
      );

      const shippingFee =
        order.shippingFee !== undefined
          ? Number(order.shippingFee)
          : Number(existingOrder.shippingFee);

      const discount =
        order.discount !== undefined
          ? Number(order.discount)
          : Number(existingOrder.discount);

      if (discount < 0 || discount > 100) {
        throw new BadRequestException(
          'Discount must be between 0 and 100',
        );
      }

      const discountAmount =
        subTotal * (discount / 100);

      const total =
        subTotal + shippingFee - discountAmount;

      existingOrder.shippingFee = shippingFee;
      existingOrder.discount = discount;
      existingOrder.subTotal = subTotal;
      existingOrder.Total = total;

      if (order.address !== undefined) {
        existingOrder.address = order.address;
      }

      await this.ordersRepo.save(existingOrder);

      const updatedOrder = await this.getOrderById(
        id,
        userId,
        'Customer',
      );

      return {
        message: `Order with ID ${id} updated successfully`,
        data: updatedOrder,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      throw new BadRequestException(
        `Order with ID ${id} failed to update`,
      );
    }
  }

  // =====================================================
  // UPDATE ORDER STATUS (ADMIN / MANAGER)
  // =====================================================

  async updateOrderStatus(
    id: number,
    status: string,
  ): Promise<object> {
    try {
      const order = await this.ordersRepo.findOne({
        where: {
          orderId: id,
        },
      });

      if (!order) {
        throw new NotFoundException(
          `Order with ID ${id} not found`,
        );
      }

      order.status = status;

      await this.ordersRepo.save(order);

      return {
        message: 'Order status updated successfully',
        data: {
          orderId: order.orderId,
          status: order.status,
        },
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      throw new BadRequestException(
        'Failed to update order status',
      );
    }
  }

  // =====================================================
  // DELETE ORDER
  // =====================================================

  async deleteOrder(
    id: number,
    userId: number,
  ): Promise<object> {
    try {
      const order = await this.ordersRepo.findOne({
        where: {
          orderId: id,
          users: {
            userId,
          },
        },
        relations: {
          users: true,
        },
      });

      if (!order) {
        throw new NotFoundException(
          `Order with ID ${id} not found`,
        );
      }

      await this.ordersRepo.delete(id);

      return {
        message: `Order with ID ${id} deleted successfully`,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      throw new BadRequestException(
        `Order with ID ${id} failed to delete`,
      );
    }
  }
}
