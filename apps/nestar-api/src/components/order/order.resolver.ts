// src/components/order/order.resolver.ts
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';

import { OrderService } from './order.service';
import { AdminOrder, Order, Orders } from '../../libs/dto/order/order';

import {
	CreateOrderInput,
	CancelOrderInput,
	OrdersInquiry,
	RequestReturnItemInput,
} from '../../libs/dto/order/order.input';
import {
	AdminOrderUpdate,
	ShopUpdateOrderItemReturnInput,
	UpdateOrderItemDeliveryInput,
} from '../../libs/dto/order/order.update';

import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthMember } from '../auth/decorators/authMember.decorator';

import { MemberType } from '../../libs/enums/member.enum';
import { Types } from 'mongoose';
import { shapeIntoMongoObjectId } from '../../libs/config';

@Resolver(() => Order)
export class OrderResolver {
	constructor(private readonly orderService: OrderService) {}

	/* =========================================================
		USER (BUYER)
	========================================================= */

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.USER)
	@Mutation(() => Order)
	async createOrder(
		@Args('input') input: CreateOrderInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Order> {
		input.memberId = memberId;
		return await this.orderService.createOrder(input);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.USER)
	@Mutation(() => Order)
	async checkoutOrder(
		@Args('orderId') orderIdStr: string,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Order> {
		const orderId = shapeIntoMongoObjectId(orderIdStr);
		return await this.orderService.checkoutOrder(orderId, memberId);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.USER)
	@Query(() => Orders)
	async getMyOrders(@Args('input') input: OrdersInquiry, @AuthMember('_id') memberId: Types.ObjectId): Promise<Orders> {
		return await this.orderService.getMyOrders(input, memberId);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.USER)
	@Query(() => Order)
	async getMyOrder(@Args('orderId') orderIdStr: string, @AuthMember('_id') memberId: Types.ObjectId): Promise<Order> {
		const orderId = shapeIntoMongoObjectId(orderIdStr);
		return await this.orderService.getMyOrder(orderId, memberId);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.USER)
	@Mutation(() => Order)
	async cancelOrder(
		@Args('input') input: CancelOrderInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Order> {
		input.memberId = memberId;
		return await this.orderService.cancelOrder(input);
	}

	// request return for ONE item (item-level return)
	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.USER)
	@Mutation(() => Order)
	async requestReturnItem(
		@Args('input') input: RequestReturnItemInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Order> {
		input.memberId = memberId;
		return await this.orderService.requestReturnItem(input);
	}

	/* =========================================================
		SHOP / AGENT (SELLER)
	========================================================= */

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.AGENT)
	@Query(() => Orders)
	async getShopOrders(@Args('input') input: OrdersInquiry, @AuthMember('_id') shopId: Types.ObjectId): Promise<Orders> {
		return await this.orderService.getShopOrders(input, shopId);
	}

	// shop can view ONE order but service must return only shop's items OR validate ownership
	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.AGENT)
	@Query(() => Order)
	async getShopOrder(@Args('orderId') orderIdStr: string, @AuthMember('_id') shopId: Types.ObjectId): Promise<Order> {
		const orderId = shapeIntoMongoObjectId(orderIdStr);
		return await this.orderService.getShopOrder(orderId, shopId);
	}

	// SHOP: update DELIVERY on ONE orderItem (item-level shipping)
	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.AGENT)
	@Mutation(() => Order)
	async updateOrderItemDelivery(
		@Args('input') input: UpdateOrderItemDeliveryInput,
		@AuthMember('_id') shopId: Types.ObjectId,
	): Promise<Order> {
		return await this.orderService.updateOrderItemDelivery(input, shopId);
	}

	// SHOP: update RETURN status on ONE orderItem (approve/reject/returned etc)
	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.AGENT)
	@Mutation(() => Order)
	async updateOrderItemReturnStatus(
		@Args('input') input: ShopUpdateOrderItemReturnInput,
		@AuthMember('_id') shopId: Types.ObjectId,
	): Promise<Order> {
		return await this.orderService.updateOrderItemReturnStatus(input, shopId);
	}

	/* =========================================================
		ADMIN
	========================================================= */

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.ADMIN)
	@Query(() => Orders)
	async getAllOrdersByAdmin(@Args('input') input: OrdersInquiry): Promise<Orders> {
		return await this.orderService.getAllOrdersByAdmin(input);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.ADMIN)
	@Query(() => Order)
	async getOrderByIdByAdmin(@Args('orderId') orderIdStr: string): Promise<Order> {
		const orderId = shapeIntoMongoObjectId(orderIdStr);
		return await this.orderService.getOrderByIdByAdmin(orderId);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.ADMIN)
	@Query(() => Order)
	async getOrderByCodeByAdmin(@Args('orderCode') orderCode: string): Promise<Order> {
		return await this.orderService.getOrderByCodeByAdmin(orderCode);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.ADMIN)
	@Mutation(() => AdminOrder)
	async adminUpdateOrder(
		@Args('input') input: AdminOrderUpdate,
		@AuthMember('_id') adminId: Types.ObjectId,
	): Promise<AdminOrder> {
		return await this.orderService.adminUpdateOrder(input, adminId);
	}
}
