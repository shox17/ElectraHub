import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';
import { DeliveryStatus, OrderStatus, ReturnStatus } from '../../enums/order.enum';
import { Types } from 'mongoose';

/* =========================================================
   ADMIN / GENERIC ORDER UPDATE (order-level)
   - OK to keep, but SHOP should not use this
========================================================= */

@InputType()
export class OrderUpdate {
	@IsNotEmpty()
	@Field(() => String)
	_id: Types.ObjectId;

	@IsOptional()
	@IsEnum(OrderStatus)
	@Field(() => OrderStatus, { nullable: true })
	orderStatus?: OrderStatus;

	@IsOptional()
	@IsString()
	@Length(3, 200)
	@Field(() => String, { nullable: true })
	returnReason?: string;
}

@InputType()
export class AdminOrderUpdate {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	_id: Types.ObjectId;

	// Admin can override orderStatus (but we will validate allowed transitions in service)
	@IsOptional()
	@IsEnum(OrderStatus)
	@Field(() => OrderStatus, { nullable: true })
	orderStatus?: OrderStatus;

	// Internal note. Not visible to user/shop (returned only from AdminOrder type)
	@IsOptional()
	@IsString()
	@Length(2, 500)
	@Field(() => String, { nullable: true })
	adminNote?: string;
}

/* =========================================================
   SHOP: item-level delivery update
========================================================= */

@InputType()
export class UpdateOrderItemDeliveryInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	orderItemId: Types.ObjectId;

	@IsEnum(DeliveryStatus)
	@Field(() => DeliveryStatus)
	deliveryStatus: DeliveryStatus;
}

/* =========================================================
   SHOP: item-level return handling
========================================================= */

@InputType()
export class ShopUpdateOrderItemReturnInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	orderItemId: Types.ObjectId;

	@IsEnum(ReturnStatus)
	@Field(() => ReturnStatus)
	returnStatus: ReturnStatus;
}
