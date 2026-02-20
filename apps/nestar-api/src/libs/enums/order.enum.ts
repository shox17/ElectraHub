import { registerEnumType } from '@nestjs/graphql';

export enum OrderStatus {
	PENDING = 'PENDING', // created, waiting for payment
	PROCESSING = 'PROCESSING', // paid, preparing
	SHIPPED = 'SHIPPED',
	PARTIALLY_SHIPPED = 'PARTIALLY_SHIPPED',
	DELIVERED = 'DELIVERED',
	PARTIALLY_DELIVERED = 'PARTIALLY_DELIVERED',
	CANCELLED = 'CANCELLED',

	RETURN_REQUESTED = 'RETURN_REQUESTED',
	PARTIALLY_RETURN_REQUESTED = 'PARTIALLY_RETURN_REQUESTED',
	RETURNED = 'RETURNED',
	PARTIAL_RETURNED = 'PARTIAL_RETURNED',
	REFUNDED = 'REFUNDED',
	PARTIAL_REFUNDED = 'PARTIAL_REFUNDED',
}

registerEnumType(OrderStatus, { name: 'OrderStatus' });

export enum PaymentStatus {
	PENDING = 'PENDING',
	PAID = 'PAID',
	FAILED = 'FAILED',
	REFUNDED = 'REFUNDED',
	PARTIAL_REFUNDED = 'PARTIAL_REFUNDED',
}

registerEnumType(PaymentStatus, { name: 'PaymentStatus' });

export enum DeliveryStatus {
	PENDING = 'PENDING',
	PROCESSING = 'PROCESSING',
	SHIPPED = 'SHIPPED',
	DELIVERED = 'DELIVERED',
}

registerEnumType(DeliveryStatus, { name: 'DeliveryStatus' });

export enum ReturnStatus {
	NONE = 'NONE',
	REQUESTED = 'REQUESTED',
	APPROVED = 'APPROVED',
	REJECTED = 'REJECTED',
	RETURNED = 'RETURNED',
	REFUNDED = 'REFUNDED',
}

registerEnumType(ReturnStatus, { name: 'ReturnStatus' });

export enum ShopAllowedReturnStatus {
	APPROVED = ReturnStatus.APPROVED,
	REJECTED = ReturnStatus.REJECTED,
	RETURNED = ReturnStatus.RETURNED,
}

registerEnumType(ShopAllowedReturnStatus, { name: 'ShopAllowedReturnStatus' });
