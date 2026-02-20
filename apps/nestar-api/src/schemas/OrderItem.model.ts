import mongoose, { Schema } from 'mongoose';
import { DeliveryStatus, ReturnStatus } from '../libs/enums/order.enum';

const OrderItemSchema = new Schema(
	{
		orderId: {
			type: Schema.Types.ObjectId,
			ref: 'Order',
			required: true,
			index: true,
		},

		productId: {
			type: Schema.Types.ObjectId,
			ref: 'Product',
			required: true,
		},

		shopId: {
			type: Schema.Types.ObjectId,
			ref: 'Member',
			required: true,
			index: true,
		},

		itemQuantity: {
			type: Number,
			required: true,
			min: 1,
		},

		itemPrice: {
			type: Number,
			required: true,
			min: 0,
		},

		itemTotal: {
			type: Number,
			required: true,
			min: 0,
		},

		productNameSnapshot: {
			type: String,
			trim: true,
		},

		deliveryStatus: {
			type: String,
			enum: DeliveryStatus,
			default: DeliveryStatus.PENDING,
			index: true,
		},

		shippedAt: { type: Date },
		deliveredAt: { type: Date },

		returnStatus: {
			type: String,
			enum: ReturnStatus,
			default: ReturnStatus.NONE,
			index: true,
		},
		returnReason: { type: String, trim: true },
		returnRequestedAt: { type: Date },
		approvedAt: { type: Date },
		rejectedAt: { type: Date },
		returnedAt: { type: Date },
		refundedAt: { type: Date },
	},
	{ timestamps: true, collection: 'orderItems' },
);

OrderItemSchema.index({ orderId: 1 });
OrderItemSchema.index({ shopId: 1 });
OrderItemSchema.index({ shopId: 1, deliveryStatus: 1 });
OrderItemSchema.index({ shopId: 1, returnStatus: 1 });

export default OrderItemSchema;
