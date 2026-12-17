import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { OrderItems } from '../orderitems/entities/orderitems.entity.js';
import { Repository } from 'typeorm';
import { Products } from '../products/entities/products.entity.js';
import { CreateOrderDto } from './dtos/create-order.dto.js';
import { Orders } from './entities/order.entity.js';
import { PartialUpdateOrderdto } from './dtos/partial-update-order.dto.js';
import { BillsService } from '../bills/bills.service.js';
import { CreateBillsDto } from '../bills/dtos/create-bills.dto.js';

@Injectable()
export class OrdersService {

    constructor(@InjectRepository(Orders) private readonly ordersRepo: Repository<Orders>,
                @InjectRepository(OrderItems) private readonly orderItemsRepo: Repository<OrderItems>,
                @InjectRepository(Products)private readonly productsRepo: Repository<Products>,
                private readonly billService: BillsService
        ) {}
    
async createOrder(order: CreateOrderDto): Promise< Object> {
    try{
        let subTotal = 0;

    const orderItems: OrderItems[] = [];
    for (const item of order.orderItems) {

        const product = await this.productsRepo.findOne({
            where: {
                productId: item.productId
            }
        });
        if (!product) {
           return `Product with ID ${item.productId} not found`;
        }

        const lineTotal = Number(product.price) * item.quantity;
        subTotal += lineTotal;

        const orderItem = this.orderItemsRepo.create({
            productName: product.name,
            quantity: item.quantity,
            unitPrice: Number(product.price),
            lineTotal: lineTotal,
            product: product
        });

        orderItems.push(orderItem);
    }
    const shippingFee = Number(order.shippingFee);
    const discount = Number(order.discount);

    const discountAmount = subTotal * (discount / 100);

    const total = subTotal + shippingFee - discountAmount;

    const or = this.ordersRepo.create({
        shippingFee: shippingFee,
        discount: discount,
        subTotal: subTotal,
        Total: total,
        address: order.address
    });
    const savedOrder = await this.ordersRepo.save(or);

    for (const item of orderItems) {
        item.order = savedOrder;
    }
    await this.orderItemsRepo.save(orderItems);

    const result = await this.ordersRepo.findOne({
        where: {
            orderId: savedOrder.orderId
        },select:{
            orderItems:{
                orderItemId:true,
                quantity:true,
                product:{
                    name:true,
                }
            }
        },
        relations: {
            orderItems: {
                product: true
            }
        }
    });
    const bill = await this.billService.createBill({
        orderId: savedOrder.orderId,
        subtotal: subTotal,
        discount: discount,
        shippingFee: shippingFee,
        tax: 0,
        paymentMethod: "Cash on Delivery",
        paymentStatus: "Pending",
        transactionId: "PENDING"
    });

    return {
        message: "Order created successfully",
        data: result,
        bill: bill
    };

    }catch{
         throw new BadRequestException("Order failed to create");
    }   
}


async getAllOrders(): Promise<Object> {
    try {
        const allOrders = await this.ordersRepo.find({
            relations: {
                orderItems: {
                    product: true
                }
            },select:{
                orderItems:{
                    orderItemId:true,
                    product:{
                        name:true,
                    }
                },
                
            }
        });

        return {
            message: 'All orders retrieved successfully',
            data: allOrders
        };

    } catch {
        throw new BadRequestException('Failed to retrieve orders');
    }
}

async getOrderById(id: number): Promise<Object> {
    try {
        const order = await this.ordersRepo.findOne({
            where: {
                orderId: id
            },
            select: {
                orderId: true,
                status: true,
                shippingFee: true,
                discount: true,
                subTotal: true,
                Total: true,
                address: true,
                orderItems: {
                    orderItemId: true,
                    productName:true,
                }
            },
            relations: {
                orderItems: true
            }
        });

        if (!order) {
            return `Order with ID ${id} not found`;
        }

        return {
            message: 'Order retrieved successfully',
            data: order
        };

    } catch {
        throw new BadRequestException('Failed to retrieve order');
    }
}

async PartiallyupdateOrder(id: number,order: PartialUpdateOrderdto): Promise<Object | string> {
    try {
        const or = await this.ordersRepo.findOne({
            where: { orderId: id }
        });

        if (or) {
            if (order.orderItems !== undefined) {
                for (const itemData of order.orderItems) {
                    const item = await this.orderItemsRepo.findOne({
                        where: {
                            orderItemId: itemData.orderItemId,
                            order: {
                                orderId: id
                            }
                        },
                        relations: {
                            product: true
                        }
                    });
                    if (!item) {                       
                        return `Order item with ID ${itemData.orderItemId} not found in order ${id}`;                       
                    }

                    const product = itemData.productId !== undefined ? await this.productsRepo.findOne({
                            where: {
                                productId: itemData.productId
                            }
                        }): item.product;

                    if (!product) {
                        return `Product not found`;
                    }

                    let quantity: number;
                    let unitPrice: number;
                    if (itemData.quantity !== undefined) {
                        quantity = itemData.quantity;
                    } else {
                        quantity = item.quantity;
                    }
                    if (itemData.productId !== undefined) {
                        unitPrice = Number(product.price);
                    } else {
                        unitPrice = Number(item.unitPrice);
                    } 
                                      
                    item.product = product;
                    item.productName = product.name;
                    item.quantity = quantity;
                    item.unitPrice = unitPrice;
                    item.lineTotal = unitPrice * quantity;

                    await this.orderItemsRepo.save(item);
                }
            }
            const allOrderItems = await this.orderItemsRepo.find({
                where: {
                    order: {
                        orderId: id
                    }
                }
            });

            let subTotal = 0;
            for (const item of allOrderItems) {
                subTotal = subTotal + Number(item.lineTotal);
            }
            const shippingFee = order.shippingFee !== undefined ? Number(order.shippingFee) : Number(or.shippingFee);
            const discount = order.discount !== undefined ? Number(order.discount) : Number(or.discount);

            const discountAmount = subTotal * (discount / 100);

            const total = subTotal + shippingFee - discountAmount;

            const updateData = {
                ...(order.shippingFee !== undefined && {shippingFee: shippingFee}),
                ...(order.discount !== undefined && {discount: discount}),
                ...(order.address !== undefined && { address: order.address}),

                subTotal: subTotal,
                Total: total
            };

            const res = (await this.ordersRepo.update(id, updateData)).affected;
            if (res != null && res > 0) {
                const updatedOrder = await this.ordersRepo.findOne({
                    where: {
                        orderId: id
                    },select:{
                        orderItems:{
                            orderItemId:true,
                            quantity:true,
                            product:{
                                name:true,
                            }
                        }
                    },
                    relations: {
                        orderItems: {
                            product: true
                        }
                    }
                });
                return {
                    message: `Order with ID ${id} updated successfully`,
                    data: updatedOrder!
                };
            } else {
                return `Order with ID ${id} failed to update`;
            }
        } else {
            return `Order with ID ${id} not found`;
        }

    } catch (error) {
        throw new BadRequestException(`Order with ID ${id} failed to update`);
    }
}


async deleteOrder(id: number): Promise<Object | string> {
    try {
        const or = await this.ordersRepo.findOne({
            where: {
                orderId: id
            }
        });

        if (or) {
            const res = (await this.ordersRepo.delete(id)).affected;
            if (res != null && res > 0) {
                return {
                    message: `Order with ID ${id} deleted successfully`
                };

            } else {
                return `Order with ID ${id} failed to delete`;
            }

        } else {
            return `Order with ID ${id} not found`;
        }

    } catch {
        throw new BadRequestException(`Order with ID ${id} failed to delete`);
    }
}


}


    