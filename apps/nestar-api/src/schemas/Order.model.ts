import mongoose, { Schema } from 'mongoose';
import { OrderStatus, PaymentStatus } from '../libs/enums/order.enum';

const OrderSchema = new Schema(
	{
		memberId: {
			type: Schema.Types.ObjectId,
			ref: 'Member',
			required: true,
			index: true,
		},

		orderCode: {
			type: String,
			required: true,
			unique: true,
			index: true,
			uppercase: true,
			trim: true,
		},

		// totals
		orderSubtotal: {
			type: Number,
			required: true,
			min: 0,
		},

		orderDelivery: {
			type: Number,
			required: true,
			min: 0,
		},

		orderTotal: {
			type: Number,
			required: true,
			min: 0,
		},

		// statuses
		orderStatus: {
			type: String,
			enum: OrderStatus,
			default: OrderStatus.PENDING,
			index: true,
		},

		paymentStatus: {
			type: String,
			enum: PaymentStatus,
			default: PaymentStatus.PENDING,
			index: true,
		},

		// basic shipping snapshot (electronics needs delivery info)
		deliveryAddress: { type: String, required: true, trim: true },
		phone: { type: String, required: true, trim: true },

		adminNotes: [
			{
				note: { type: String, trim: true, required: true },
				adminId: { type: Schema.Types.ObjectId, ref: 'Member', required: true },
				createdAt: { type: Date, default: Date.now },
			},
		],

		// soft delete (instead of DELETE status)
		isDeleted: { type: Boolean, default: false, index: true },
	},
	{ timestamps: true, collection: 'orders' },
);

OrderSchema.index({ memberId: 1, createdAt: -1 });
OrderSchema.index({ 'adminNotes.adminId': 1 });

export default OrderSchema;
