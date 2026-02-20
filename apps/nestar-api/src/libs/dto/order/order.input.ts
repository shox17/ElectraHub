import { Field, InputType, Int } from '@nestjs/graphql';
import {
	IsArray,
	IsEnum,
	IsIn,
	IsInt,
	IsMongoId,
	IsNotEmpty,
	IsOptional,
	IsString,
	Length,
	Min,
	ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Types } from 'mongoose';
import { Direction } from '../../enums/common.enum';
import {
	DeliveryStatus,
	OrderStatus,
	PaymentStatus,
	ReturnStatus,
	ShopAllowedReturnStatus,
} from '../../enums/order.enum';
import { availableOrderSorts } from '../../config';

@InputType()
export class OrderItemInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	productId: Types.ObjectId;

	@IsInt()
	@Min(1)
	@Field(() => Int)
	quantity: number;
}

@InputType()
export class CreateOrderInput {
	@IsArray()
	@ValidateNested({ each: true })
	@Type(() => OrderItemInput)
	@Field(() => [OrderItemInput])
	items: OrderItemInput[];

	@IsNotEmpty()
	@IsString()
	@Length(3, 200)
	@Field(() => String)
	deliveryAddress: string;

	@IsNotEmpty()
	@IsString()
	@Length(7, 30)
	@Field(() => String)
	phone: string;

	// set from auth in resolver
	memberId?: Types.ObjectId;
}

@InputType()
export class CancelOrderInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	orderId: Types.ObjectId;

	memberId?: Types.ObjectId;
}

@InputType()
export class RequestReturnItemInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	orderItemId: Types.ObjectId;

	@IsNotEmpty()
	@IsString()
	@Length(3, 200)
	@Field(() => String)
	reason: string;

	memberId?: Types.ObjectId;
}

@InputType()
class OrderSearchInput {
	@IsOptional()
	@IsEnum(OrderStatus)
	@Field(() => OrderStatus, { nullable: true })
	orderStatus?: OrderStatus;

	@IsOptional()
	@IsEnum(PaymentStatus)
	@Field(() => PaymentStatus, { nullable: true })
	paymentStatus?: PaymentStatus;

	@IsOptional()
	@IsEnum(DeliveryStatus)
	@Field(() => DeliveryStatus, { nullable: true })
	deliveryStatus?: DeliveryStatus;

	@IsOptional()
	@IsEnum(ReturnStatus)
	@Field(() => ReturnStatus, { nullable: true })
	returnStatus?: ReturnStatus;
}

@InputType()
export class OrdersInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableOrderSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => OrderSearchInput)
	search: OrderSearchInput;
}
