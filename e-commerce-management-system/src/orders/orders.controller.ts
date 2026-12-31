
import {
  Body,
  Controller,
  Post,
  Get,
  Patch,
  Param,
  ParseIntPipe,
  Delete,
  UseGuards,
  Req,
} from "@nestjs/common";

import type { Request } from "express";
import { OrdersService } from "./orders.service.js";
import { CreateOrderDto } from "./dtos/create-order.dto.js";
import { PartialUpdateOrderdto } from "./dtos/partial-update-order.dto.js";
import { UpdateOrderStatusDto } from "./dtos/update-order-status.dto.js";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtGuard } from "../auth/jwtGuard.guard.js";
import { RolesGuard } from "../auth/roles/roles/roles.guard.js";
import { Roles } from "../auth/roles/roles/roles.decorator.js";

interface AuthenticatedRequest extends Request {
  user: {
    id: number;
    email: string;
    role: string;
  };
}

@ApiTags("Orders")
@ApiBearerAuth()
@UseGuards(JwtGuard, RolesGuard)
@Controller("orders")
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Roles("Customer")
  @Post()
  async createOrder(
    @Body() order: CreateOrderDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return await this.ordersService.createOrder(
      order,
      req.user.id,
    );
  }

  @Roles("Customer", "Manager", "Admin")
  @Get()
  async getAllOrders(@Req() req: AuthenticatedRequest) {
    return await this.ordersService.getAllOrders(
      req.user.id,
      req.user.role,
    );
  }

  @Roles("Customer", "Manager", "Admin")
  @Get(":id")
  async getOrderById(
    @Param("id", ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return await this.ordersService.getOrderById(
      id,
      req.user.id,
      req.user.role,
    );
  }

  @Roles("Customer")
  @Patch(":id")
  async partiallyUpdateOrder(
    @Param("id", ParseIntPipe) id: number,
    @Body() order: PartialUpdateOrderdto,
    @Req() req: AuthenticatedRequest,
  ) {
    return await this.ordersService.PartiallyupdateOrder(
      id,
      order,
      req.user.id,
    );
  }

  // Admin and Manager can update order status
  @Roles("Manager", "Admin")
  @Patch(":id/status")
  async updateOrderStatus(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: UpdateOrderStatusDto,
  ) {
    return await this.ordersService.updateOrderStatus(
      id,
      body.status,
    );
  }

  @Roles("Customer")
  @Delete(":id")
  async deleteOrder(
    @Param("id", ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return await this.ordersService.deleteOrder(
      id,
      req.user.id,
    );
  }
}
