import { Field, Int, ObjectType } from '@nestjs/graphql';
import mongoose from 'mongoose';
import { OrderStatus, PaymentStatus } from '../../enums/order.enum';
import { Member, TotalCounter } from '../member/member';
import { Product } from '../product/product';
import { DeliveryStatus, ReturnStatus } from '../../enums/order.enum';

@ObjectType()
export class Order {
	@Field(() => String)
	_id: mongoose.ObjectId;

	@Field(() => String)
	orderCode: string;

	@Field(() => String)
	memberId: mongoose.ObjectId;

	@Field(() => OrderStatus)
	orderStatus: OrderStatus;

	@Field(() => PaymentStatus)
	paymentStatus: PaymentStatus;

	@Field(() => Number)
	orderSubtotal: number;

	@Field(() => Number)
	orderDelivery: number;

	@Field(() => Number)
	orderTotal: number;

	@Field(() => String)
	deliveryAddress: string;

	@Field(() => String)
	phone: string;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** from aggregation */

	@Field(() => Member, { nullable: true })
	memberData?: Member;

	@Field(() => [OrderItem], { nullable: true })
	orderItems?: OrderItem[];

	@Field(() => [Product], { nullable: true })
	productData?: Product[];
}

@ObjectType()
export class OrderItem {
	@Field(() => String)
	_id: mongoose.ObjectId;

	@Field(() => String)
	orderId: mongoose.ObjectId;

	@Field(() => String)
	productId: mongoose.ObjectId;

	@Field(() => String)
	shopId: mongoose.ObjectId;

	@Field(() => Int)
	itemQuantity: number;

	@Field(() => Number)
	itemPrice: number;

	@Field(() => Number)
	itemTotal: number;

	@Field(() => String, { nullable: true })
	productNameSnapshot?: string;

	/* DELIVERY */

	@Field(() => DeliveryStatus)
	deliveryStatus: DeliveryStatus;

	@Field(() => Date, { nullable: true })
	shippedAt?: Date;

	@Field(() => Date, { nullable: true })
	deliveredAt?: Date;

	/* RETURN */

	@Field(() => ReturnStatus)
	returnStatus: ReturnStatus;

	@Field(() => String, { nullable: true })
	returnReason?: string;

	@Field(() => Date, { nullable: true })
	returnRequestedAt?: Date;

	@Field(() => Date, { nullable: true })
	returnedAt?: Date;

	@Field(() => Date, { nullable: true })
	approvedAt?: Date;

	@Field(() => Date, { nullable: true })
	rejectedAt?: Date;

	@Field(() => Date, { nullable: true })
	refundedAt?: Date;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;
}

@ObjectType()
export class Orders {
	@Field(() => [Order])
	list: Order[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter?: TotalCounter[];
}

@ObjectType()
export class AdminNote {
	@Field(() => String)
	note: string;

	@Field(() => String)
	adminId: mongoose.ObjectId;

	@Field(() => Date)
	createdAt: Date;
}

@ObjectType()
export class AdminOrder extends Order {
	@Field(() => [AdminNote], { nullable: true })
	adminNotes?: AdminNote[];
}
