import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { Message } from '../../libs/enums/common.enum';
import {
	DeliveryStatus,
	OrderStatus,
	PaymentStatus,
	ReturnStatus,
	ShopAllowedReturnStatus,
} from '../../libs/enums/order.enum';

import { AdminOrder, Order, Orders } from '../../libs/dto/order/order';
import {
	CancelOrderInput,
	CreateOrderInput,
	OrdersInquiry,
	RequestReturnItemInput,
} from '../../libs/dto/order/order.input';
import { lookupMember, lookupOrderItems, lookupProducts } from '../../libs/config';
import { T } from '../../libs/types/common';
import {
	AdminOrderUpdate,
	ShopUpdateOrderItemReturnInput,
	UpdateOrderItemDeliveryInput,
} from '../../libs/dto/order/order.update';
import { NotificationService } from '../notification/notification.service';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';

@Injectable()
export class OrderService {
	constructor(
		@InjectModel('Order') private readonly orderModel: Model<any>,
		@InjectModel('OrderItem') private readonly orderItemModel: Model<any>,
		@InjectModel('Product') private readonly productModel: Model<any>,
		private readonly notificationService: NotificationService,
	) {}

	/* ================================
	   CREATE ORDER (USER)
	================================ */

	public async createOrder(input: CreateOrderInput): Promise<Order> {
		if (!input.memberId) throw new BadRequestException(Message.BAD_REQUEST);
		if (!input.items || input.items.length === 0) throw new BadRequestException(Message.BAD_REQUEST);

		// Load products from DB (price snapshot source)
		const productIds = input.items.map((i) => i.productId);

		const products = await this.productModel
			.find({ _id: { $in: productIds } })
			.select({ productPrice: 1, productTitle: 1, stockQty: 1, memberId: 1 })
			.lean();

		if (!products || products.length === 0) throw new NotFoundException(Message.PRODUCT_NOT_FOUND);

		// Subtotal from DB prices
		let subtotal = 0;
		for (const item of input.items) {
			const product = products.find((p) => String(p._id) === String(item.productId));
			if (!product) throw new NotFoundException(Message.PRODUCT_NOT_FOUND);
			if (Number(product.stockQty) < Number(item.quantity)) throw new BadRequestException(Message.PRODUCT_OUT_OF_STOCK);
			subtotal += Number(product.productPrice) * Number(item.quantity);
		}

		// Delivery rule
		const delivery = subtotal < 500000 ? 3500 : 0;

		// OrderCode
		const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
		let orderCode = '';
		for (let i = 0; i < 7; i++) orderCode += chars[Math.floor(Math.random() * chars.length)];

		// Create order
		const newOrder = await this.orderModel.create({
			memberId: input.memberId,
			orderCode,
			orderSubtotal: subtotal,
			orderDelivery: delivery,
			orderTotal: subtotal + delivery,
			orderStatus: OrderStatus.PENDING,
			paymentStatus: PaymentStatus.PENDING,
			deliveryAddress: input.deliveryAddress,
			phone: input.phone,
			isDeleted: false,
		});

		// Record order items
		await this.recordOrderItems(newOrder._id, input.items, products);

		const orderItems = await this.orderItemModel
			.find({ orderId: newOrder._id })
			.select({ shopId: 1, productNameSnapshot: 1 })
			.lean();

		const uniqueShopIds = [...new Set(orderItems.map((i) => i.shopId))];

		await Promise.all(
			uniqueShopIds.map(async (shopId) => {
				await this.notificationService.createEventNotification({
					notificationType: NotificationType.ORDER,
					notificationGroup: NotificationGroup.ORDER,
					authorId: input.memberId, // buyer is actor
					receiverId: shopId, // shop receives
					notificationTitle: 'New order received',
					notificationDesc: `Order ${newOrder.orderCode}`,
					orderId: newOrder._id,
					dedupeKey: `ORDER:NEW:${newOrder._id}:${shopId}`,
				});
			}),
		);

		return newOrder;
	}

	private async recordOrderItems(
		orderId: Types.ObjectId,
		items: CreateOrderInput['items'],
		products: any[],
	): Promise<void> {
		const promisedList = items.map(async (item) => {
			const p = products.find((x) => String(x._id) === String(item.productId));
			if (!p) throw new NotFoundException(Message.PRODUCT_NOT_FOUND);

			// decrease stock -1
			const updated = await this.productModel.findOneAndUpdate(
				{ _id: p._id, stockQty: { $gte: item.quantity } },
				{ $inc: { stockQty: -item.quantity } },
				{ new: true },
			);

			if (!updated) throw new BadRequestException(Message.PRODUCT_OUT_OF_STOCK);

			return await this.orderItemModel.create({
				orderId,
				productId: p._id,
				shopId: p.memberId,
				itemQuantity: item.quantity,
				itemPrice: p.productPrice,
				itemTotal: Number(p.productPrice) * Number(item.quantity),
				productNameSnapshot: p.productTitle ?? '',
				deliveryStatus: DeliveryStatus.PENDING,
				returnStatus: ReturnStatus.NONE,
			});
		});

		await Promise.all(promisedList);
	}

	/* ================================
	   CHECKOUT ORDER (USER)
	================================ */

	public async checkoutOrder(orderId: Types.ObjectId, memberId: Types.ObjectId): Promise<Order> {
		// find order owned by buyer
		const order = await this.orderModel.findOne({
			_id: orderId,
			memberId,
			isDeleted: false,
		});

		if (!order) throw new NotFoundException(Message.ORDER_NOT_FOUND);

		// validate state
		if (order.orderStatus === OrderStatus.CANCELLED) {
			throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		}

		// already paid?
		if (order.paymentStatus === PaymentStatus.PAID) {
			return await this.getMyOrder(orderId, memberId); // return enriched order
		}

		// only allow pay from pending
		if (order.paymentStatus !== PaymentStatus.PENDING || order.orderStatus !== OrderStatus.PENDING) {
			throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		}

		// update order
		order.paymentStatus = PaymentStatus.PAID;
		order.orderStatus = OrderStatus.PROCESSING;
		await order.save();

		const items = await this.orderItemModel.find({ orderId: order._id }).select({ shopId: 1 }).lean();
		const uniqueShopIds = [...new Set(items.map((i) => i.shopId))];

		await Promise.all(
			uniqueShopIds.map((shopId) =>
				this.notificationService.createEventNotification({
					notificationType: NotificationType.ORDER,
					notificationGroup: NotificationGroup.ORDER,
					authorId: memberId, // buyer
					receiverId: shopId,
					notificationTitle: 'Order paid',
					notificationDesc: `Order ${order.orderCode} is paid and ready to process`,
					orderId: order._id,
					dedupeKey: `ORDER:PAID:${order._id}:${shopId}`,
				}),
			),
		);

		// update ALL order items delivery status
		await this.orderItemModel.updateMany(
			{ orderId: order._id, deliveryStatus: DeliveryStatus.PENDING },
			{ $set: { deliveryStatus: DeliveryStatus.PROCESSING } },
		);

		// return full order view (aggregation)
		return await this.getMyOrder(orderId, memberId);
	}

	/* ================================
	   GET MY ORDERS (USER)
	================================ */

	public async getMyOrders(input: OrdersInquiry, memberId: Types.ObjectId): Promise<Orders> {
		const match: T = {
			memberId,
			isDeleted: false,
		};

		// filters
		if (input?.search?.orderStatus) match.orderStatus = input?.search?.orderStatus;
		if (input?.search?.paymentStatus) match.paymentStatus = input?.search?.paymentStatus;

		// sorting
		const sortField = input?.sort ?? 'createdAt';
		const sortDir = input?.direction ?? -1;

		const skip = (input?.page - 1) * input?.limit;
		const limit = input?.limit;

		const result = await this.orderModel
			.aggregate([
				{ $match: match },
				{
					$facet: {
						list: [
							{ $sort: { [sortField]: sortDir } },
							{ $skip: skip },
							{ $limit: limit },
							// orderItems
							lookupOrderItems,
							// productData
							lookupProducts,
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.NO_DATA_FOUND);

		return result[0] as Orders;
	}

	/* ================================
	   GET MY ORDER (USER)
	================================ */

	public async getMyOrder(orderId: Types.ObjectId, memberId: Types.ObjectId): Promise<Order> {
		const match: T = {
			_id: orderId,
			memberId,
			isDeleted: false,
		};

		const result = await this.orderModel
			.aggregate([
				{ $match: match },
				{ $limit: 1 },

				// orderItems
				lookupOrderItems,

				// productData
				lookupProducts,
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.ORDER_NOT_FOUND);

		return result[0] as Order;
	}

	/* ================================
	   CANCEL ORDER (USER)
	================================ */

	public async cancelOrder(input: CancelOrderInput): Promise<Order> {
		if (!input?.orderId || !input?.memberId) {
			throw new BadRequestException(Message.BAD_REQUEST);
		}

		// Find order (ownership + active)
		const order = await this.orderModel.findOne({
			_id: input.orderId,
			memberId: input.memberId,
			isDeleted: false,
		});

		if (!order) {
			throw new NotFoundException(Message.ORDER_NOT_FOUND);
		}

		// Prevent duplicate cancel
		if (order.orderStatus === OrderStatus.CANCELLED) {
			throw new BadRequestException(Message.ORDER_ALREADY_CANCELLED);
		}

		if (order.orderStatus !== OrderStatus.PENDING || order.paymentStatus !== PaymentStatus.PENDING) {
			throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		}

		// Restore stock for each order item
		const items = await this.orderItemModel.find({
			orderId: order._id,
		});

		for (const item of items) {
			await this.productModel.updateOne({ _id: item.productId }, { $inc: { stockQty: item.itemQuantity } });
		}

		// Update order status
		order.orderStatus = OrderStatus.CANCELLED;
		await order.save();

		// Return enriched order
		const result = await this.orderModel
			.aggregate([
				{
					$match: {
						_id: order._id,
						memberId: input.memberId,
						isDeleted: false,
					},
				},
				lookupOrderItems,
				lookupProducts,
				{ $limit: 1 },
			])
			.exec();

		if (!result?.[0]) {
			throw new NotFoundException(Message.ORDER_NOT_FOUND);
		}

		return result[0] as Order;
	}

	/* ================================
	   REQUEST RETURN (USER)
	================================ */

	public async requestReturnItem(input: RequestReturnItemInput): Promise<Order> {
		if (!input.memberId) {
			throw new BadRequestException(Message.BAD_REQUEST);
		}

		// Find order item
		const orderItem = await this.orderItemModel.findById(input.orderItemId);
		if (!orderItem) {
			throw new NotFoundException(Message.ORDER_NOT_FOUND);
		}

		// Load parent order (ownership check)
		const order = await this.orderModel.findOne({
			_id: orderItem.orderId,
			memberId: input.memberId,
			isDeleted: false,
		});

		if (!order) {
			throw new NotFoundException(Message.ORDER_NOT_FOUND);
		}

		// Only delivered items can be returned
		if (orderItem.deliveryStatus !== DeliveryStatus.DELIVERED) {
			throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		}

		// Prevent duplicate return
		if (orderItem.returnStatus !== ReturnStatus.NONE) {
			throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		}

		// Update item-level return
		orderItem.returnStatus = ReturnStatus.REQUESTED;
		orderItem.returnReason = input.reason;
		orderItem.returnRequestedAt = new Date();

		await orderItem.save();

		// =========================================================
		// Recalculate ORDER status based on ALL item statuses
		// =========================================================

		const items = await this.orderItemModel.find({ orderId: order._id });

		const allRefunded = items.every((x) => x.returnStatus === ReturnStatus.REFUNDED);

		const allReturned = items.every((x) => x.returnStatus === ReturnStatus.RETURNED);

		const inReturnFlow = (s: ReturnStatus) =>
			s === ReturnStatus.REQUESTED ||
			s === ReturnStatus.APPROVED ||
			s === ReturnStatus.RETURNED ||
			s === ReturnStatus.REFUNDED;

		const anyReturnFlow = items.some((x) => inReturnFlow(x.returnStatus));
		const allReturnFlow = items.every((x) => inReturnFlow(x.returnStatus));

		if (allRefunded) {
			order.orderStatus = OrderStatus.REFUNDED;
		} else if (allReturned) {
			order.orderStatus = OrderStatus.RETURNED;
		} else if (allReturnFlow) {
			order.orderStatus = OrderStatus.RETURN_REQUESTED;
		} else if (anyReturnFlow) {
			order.orderStatus = OrderStatus.PARTIALLY_RETURN_REQUESTED;
		}

		await order.save();

		await this.notificationService.createEventNotification({
			notificationType: NotificationType.ORDER,
			notificationGroup: NotificationGroup.ORDER,
			authorId: input.memberId, // buyer
			receiverId: orderItem.shopId, // shop
			notificationTitle: 'Return requested',
			notificationDesc: input.reason?.slice(0, 120) ?? null,
			orderId: order._id,
			dedupeKey: `ORDER:RETURN:REQ:${order._id}:${orderItem._id}`,
		});

		const result = await this.orderModel.aggregate([
			{ $match: { _id: order._id } },
			lookupOrderItems,
			lookupProducts,
			{ $limit: 1 },
		]);

		return result[0];
	}

	/* ================================
	   SHOP ORDERS (SHOP)
	================================ */

	public async getShopOrders(input: OrdersInquiry, shopId: Types.ObjectId): Promise<Orders> {
		const sortField = input?.sort ?? 'createdAt';
		const sortDir = input?.direction ?? -1;
		const skip = (input.page - 1) * input.limit;
		const limit = input.limit;

		const itemMatch: any = { shopId };

		// item-level filters FIRST (very important)
		if (input?.search?.deliveryStatus) {
			itemMatch.deliveryStatus = input.search.deliveryStatus;
		}

		if (input?.search?.returnStatus) {
			itemMatch.returnStatus = input.search.returnStatus;
		}

		const result = await this.orderItemModel
			.aggregate([
				// Start from orderItems
				{ $match: itemMatch },

				// Group items by order
				{
					$group: {
						_id: '$orderId',
						orderItems: { $push: '$$ROOT' },
					},
				},

				// Lookup order
				{
					$lookup: {
						from: 'orders',
						localField: '_id',
						foreignField: '_id',
						as: 'order',
					},
				},
				{ $unwind: '$order' },

				// Order-level filters
				{
					$match: {
						'order.isDeleted': false,
						...(input?.search?.orderStatus && {
							'order.orderStatus': input.search.orderStatus,
						}),
						...(input?.search?.paymentStatus && {
							'order.paymentStatus': input.search.paymentStatus,
						}),
					},
				},

				// Lookup buyer
				lookupMember,
				{ $unwind: { path: '$memberData', preserveNullAndEmptyArrays: true } },

				// Merge order + items
				{
					$addFields: {
						'order.orderItems': '$orderItems',
						'order.memberData': '$memberData',
					},
				},
				{ $replaceRoot: { newRoot: '$order' } },

				// Lookup product data
				lookupProducts,

				// Sorting + pagination
				{ $sort: { [sortField]: sortDir } },
				{ $skip: skip },
				{ $limit: limit },
			])
			.exec();

		// meta counter (clean & fast)
		const counter = await this.orderItemModel
			.aggregate([{ $match: itemMatch }, { $group: { _id: '$orderId' } }, { $count: 'total' }])
			.exec();

		return {
			list: result ?? [],
			metaCounter: counter.length ? counter : [{ total: 0 }],
		};
	}

	/* ================================
	   SHOP ORDER (SHOP)
	================================ */

	public async getShopOrder(orderId: Types.ObjectId, shopId: Types.ObjectId): Promise<Order> {
		const result = await this.orderItemModel
			.aggregate([
				// Only this order + shop items
				{
					$match: {
						orderId,
						shopId,
					},
				},

				// Group items
				{
					$group: {
						_id: '$orderId',
						orderItems: { $push: '$$ROOT' },
					},
				},

				// Lookup order
				{
					$lookup: {
						from: 'orders',
						localField: '_id',
						foreignField: '_id',
						as: 'order',
					},
				},
				{ $unwind: '$order' },

				{
					$match: {
						'order.isDeleted': false,
					},
				},

				// Lookup buyer
				lookupMember,
				{ $unwind: { path: '$memberData', preserveNullAndEmptyArrays: true } },

				// Merge
				{
					$addFields: {
						'order.orderItems': '$orderItems',
						'order.memberData': '$memberData',
					},
				},
				{ $replaceRoot: { newRoot: '$order' } },

				// Attach product data
				lookupProducts,

				{ $limit: 1 },
			])
			.exec();

		if (!result?.[0]) {
			throw new NotFoundException(Message.ORDER_NOT_FOUND);
		}

		return result[0] as Order;
	}

	/* ================================
	UPDATE ORDER ITEM DELIVERY STATUS (SHOP)
	================================ */

	public async updateOrderItemDelivery(input: UpdateOrderItemDeliveryInput, shopId: Types.ObjectId): Promise<Order> {
		const orderItem = await this.orderItemModel.findOne({
			_id: input.orderItemId,
			shopId,
		});

		if (!orderItem) throw new NotFoundException(Message.NO_DATA_FOUND);

		const from = orderItem.deliveryStatus as DeliveryStatus;
		const to = input.deliveryStatus as DeliveryStatus;

		const allowedNext: Record<DeliveryStatus, DeliveryStatus[]> = {
			[DeliveryStatus.PENDING]: [DeliveryStatus.PROCESSING],
			[DeliveryStatus.PROCESSING]: [DeliveryStatus.SHIPPED],
			[DeliveryStatus.SHIPPED]: [DeliveryStatus.DELIVERED],
			[DeliveryStatus.DELIVERED]: [],
		};

		if (!(allowedNext[from] ?? []).includes(to)) {
			throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		}

		if (to === DeliveryStatus.SHIPPED && !orderItem.shippedAt) {
			orderItem.shippedAt = new Date();
		}

		if (to === DeliveryStatus.DELIVERED && !orderItem.deliveredAt) {
			orderItem.deliveredAt = new Date();
		}

		orderItem.deliveryStatus = to;
		await orderItem.save();

		const orderId = orderItem.orderId;

		const items = await this.orderItemModel.find({ orderId }).select({ deliveryStatus: 1 }).lean();

		if (!items.length) throw new NotFoundException(Message.ORDER_NOT_FOUND);

		const allDelivered = items.every((x: any) => x.deliveryStatus === DeliveryStatus.DELIVERED);
		const anyDelivered = items.some((x: any) => x.deliveryStatus === DeliveryStatus.DELIVERED);

		const allShippedOrMore = items.every(
			(x: any) => x.deliveryStatus === DeliveryStatus.SHIPPED || x.deliveryStatus === DeliveryStatus.DELIVERED,
		);
		const anyShippedOrMore = items.some(
			(x: any) => x.deliveryStatus === DeliveryStatus.SHIPPED || x.deliveryStatus === DeliveryStatus.DELIVERED,
		);

		const order = await this.orderModel.findOne({ _id: orderId, isDeleted: false });
		if (!order) throw new NotFoundException(Message.ORDER_NOT_FOUND);

		const locked = order.orderStatus === OrderStatus.CANCELLED || order.orderStatus === OrderStatus.REFUNDED;

		if (!locked) {
			if (allDelivered) {
				order.orderStatus = OrderStatus.DELIVERED;
			} else if (anyDelivered) {
				order.orderStatus = OrderStatus.PARTIALLY_DELIVERED;
			} else if (allShippedOrMore) {
				order.orderStatus = OrderStatus.SHIPPED;
			} else if (anyShippedOrMore) {
				order.orderStatus = OrderStatus.PARTIALLY_SHIPPED;
			}
			await order.save();
		}

		await this.notificationService.createEventNotification({
			notificationType: NotificationType.ORDER,
			notificationGroup: NotificationGroup.ORDER,
			authorId: shopId, // shop is actor
			receiverId: order.memberId, // buyer receives
			notificationTitle:
				to === DeliveryStatus.SHIPPED
					? 'Your item was shipped'
					: to === DeliveryStatus.DELIVERED
						? 'Your item was delivered'
						: 'Order update',
			notificationDesc: `Order ${order.orderCode}`,
			orderId: orderId,
			dedupeKey: `ORDER:DELIVERY:${orderId}:${orderItem._id}:${to}`, // item-specific
		});

		return await this.getShopOrder(orderId, shopId);
	}

	/* ================================
	UPDATE ORDER ITEM RETURN STATUS (SHOP)
	================================ */

	public async updateOrderItemReturnStatus(
		input: ShopUpdateOrderItemReturnInput,
		shopId: Types.ObjectId,
	): Promise<Order> {
		// Find the orderItem and verify ownership (shopId)
		const orderItem = await this.orderItemModel.findOne({
			_id: input.orderItemId,
			shopId,
		});

		if (!orderItem) throw new NotFoundException(Message.NO_DATA_FOUND);

		// Allow only shop-allowed statuses (APPROVED / REJECTED / RETURNED)
		const target = input.returnStatus as ReturnStatus;
		const shopAllowed = Object.values(ShopAllowedReturnStatus).includes(target as any);
		if (!shopAllowed) throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);

		// Must be delivered before shop can process return
		// (Return request from user already checks delivery, but we enforce again)
		if (orderItem.deliveryStatus !== DeliveryStatus.DELIVERED) {
			throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		}

		// Validate transition (production-style state machine)
		const from = orderItem.returnStatus as ReturnStatus;

		// Only these transitions are allowed for SHOP:
		const allowedNext: Record<ReturnStatus, ReturnStatus[]> = {
			[ReturnStatus.NONE]: [], // shop cannot act unless user requested
			[ReturnStatus.REQUESTED]: [ReturnStatus.APPROVED, ReturnStatus.REJECTED],
			[ReturnStatus.APPROVED]: [ReturnStatus.RETURNED],
			[ReturnStatus.REJECTED]: [],
			[ReturnStatus.RETURNED]: [], // we auto-refund, so no manual changes after
			[ReturnStatus.REFUNDED]: [],
		};

		if (!(allowedNext[from] ?? []).includes(target)) {
			throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		}

		// Apply the shop update
		if (target === ReturnStatus.APPROVED) {
			orderItem.returnStatus = ReturnStatus.APPROVED;
			orderItem.approvedAt = new Date();
		}

		if (target === ReturnStatus.REJECTED) {
			orderItem.returnStatus = ReturnStatus.REJECTED;
			orderItem.rejectedAt = new Date();
		}

		if (target === ReturnStatus.RETURNED) {
			// Shop confirms item is received back -> auto refund immediately
			orderItem.returnStatus = ReturnStatus.REFUNDED; // automatic refund
			orderItem.returnedAt = new Date();
			orderItem.refundedAt = new Date();

			// restore stock when refunded
			await this.productModel.updateOne({ _id: orderItem.productId }, { $inc: { stockQty: orderItem.itemQuantity } });
		}

		await orderItem.save();

		// Recalculate parent orderStatus/paymentStatus based on ALL items
		const orderId = orderItem.orderId;

		const items = await this.orderItemModel.find({ orderId }).select({ returnStatus: 1 }).lean();

		if (!items.length) throw new NotFoundException(Message.ORDER_NOT_FOUND);

		const refundedCount = items.filter((x: any) => x.returnStatus === ReturnStatus.REFUNDED).length;
		const returnedCount = items.filter((x: any) => x.returnStatus === ReturnStatus.RETURNED).length; // likely 0 because we auto-refund
		const requestedOrApprovedCount = items.filter(
			(x: any) => x.returnStatus === ReturnStatus.REQUESTED || x.returnStatus === ReturnStatus.APPROVED,
		).length;

		const total = items.length;

		const order = await this.orderModel.findOne({ _id: orderId, isDeleted: false });
		if (!order) throw new NotFoundException(Message.ORDER_NOT_FOUND);

		// ORDER STATUS priority
		if (refundedCount === total) {
			order.orderStatus = OrderStatus.REFUNDED;
			order.paymentStatus = PaymentStatus.REFUNDED;
		} else if (refundedCount > 0) {
			order.orderStatus = OrderStatus.PARTIAL_REFUNDED;
			order.paymentStatus = PaymentStatus.PARTIAL_REFUNDED;
		} else if (returnedCount === total) {
			order.orderStatus = OrderStatus.RETURNED;
		} else if (returnedCount > 0) {
			order.orderStatus = OrderStatus.PARTIAL_RETURNED;
		} else if (requestedOrApprovedCount === total) {
			order.orderStatus = OrderStatus.RETURN_REQUESTED;
		} else if (requestedOrApprovedCount > 0) {
			order.orderStatus = OrderStatus.PARTIALLY_RETURN_REQUESTED;
		}

		await order.save();

		await this.notificationService.createEventNotification({
			notificationType: NotificationType.ORDER,
			notificationGroup: NotificationGroup.ORDER,
			authorId: shopId,
			receiverId: order.memberId,
			notificationTitle:
				target === ReturnStatus.APPROVED
					? 'Return approved'
					: target === ReturnStatus.REJECTED
						? 'Return rejected'
						: 'Refund processed',
			notificationDesc: `Order ${order.orderCode}`,
			orderId: orderId,
			dedupeKey: `ORDER:RETURN:${orderId}:${orderItem._id}:${target}`,
		});

		// Return shop view of the order (only this shop’s items + memberData + productData)
		return await this.getShopOrder(orderId, shopId);
	}

	/* ================================
	GET ALL ORDERS (ADMIN)
	================================ */

	public async getAllOrdersByAdmin(input: OrdersInquiry): Promise<Orders> {
		const match: T = {
			isDeleted: false,
		};

		// filters
		if (input?.search?.orderStatus) match.orderStatus = input.search.orderStatus;
		if (input?.search?.paymentStatus) match.paymentStatus = input.search.paymentStatus;

		// sorting
		const sortField = input?.sort ?? 'createdAt';
		const sortDir = input?.direction ?? -1;

		const skip = (input.page - 1) * input.limit;
		const limit = input.limit;

		const result = await this.orderModel
			.aggregate([
				{ $match: match },
				{
					$facet: {
						list: [
							{ $sort: { [sortField]: sortDir } },
							{ $skip: skip },
							{ $limit: limit },

							// buyer info
							lookupMember,
							{ $unwind: { path: '$memberData', preserveNullAndEmptyArrays: true } },

							// orderItems + products
							lookupOrderItems,
							lookupProducts,

							// item-level filters (only if passed)
							...(input?.search?.deliveryStatus
								? [{ $match: { 'orderItems.deliveryStatus': input.search.deliveryStatus } }]
								: []),

							...(input?.search?.returnStatus
								? [{ $match: { 'orderItems.returnStatus': input.search.returnStatus } }]
								: []),
						],

						metaCounter: [
							// count orders after order-level filters
							{ $count: 'total' },
						],
					},
				},
			])
			.exec();

		const data = result?.[0];
		if (!data) return { list: [], metaCounter: [{ total: 0 }] };

		return {
			list: data.list ?? [],
			metaCounter: data.metaCounter?.length ? data.metaCounter : [{ total: 0 }],
		};
	}

	/* ================================
	GET ORDER BY ID (ADMIN)
	================================ */

	public async getOrderByIdByAdmin(orderId: Types.ObjectId): Promise<Order> {
		const result = await this.orderModel
			.aggregate([
				{ $match: { _id: orderId, isDeleted: false } },
				{ $limit: 1 },

				// memberData (buyer)
				lookupMember,
				{ $unwind: { path: '$memberData', preserveNullAndEmptyArrays: true } },

				// orderItems + productData
				lookupOrderItems,
				lookupProducts,
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.ORDER_NOT_FOUND);

		return result[0] as Order;
	}

	/* ================================
	GET ORDER BY CODE (ADMIN)
	================================ */

	public async getOrderByCodeByAdmin(orderCode: string): Promise<Order> {
		if (!orderCode) throw new BadRequestException(Message.BAD_REQUEST);

		const normalized = String(orderCode).trim().toUpperCase();

		const result = await this.orderModel
			.aggregate([
				{ $match: { orderCode: normalized, isDeleted: false } },
				{ $limit: 1 },

				// buyer
				lookupMember,
				{ $unwind: { path: '$memberData', preserveNullAndEmptyArrays: true } },

				// items + products
				lookupOrderItems,
				lookupProducts,
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.ORDER_NOT_FOUND);

		return result[0] as Order;
	}

	private canAdminTransition(from: OrderStatus, to: OrderStatus): boolean {
		// keep it strict (edit if you want more freedom)
		const allowed: Record<OrderStatus, OrderStatus[]> = {
			[OrderStatus.PENDING]: [OrderStatus.CANCELLED, OrderStatus.PROCESSING],
			[OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
			[OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
			[OrderStatus.PARTIALLY_SHIPPED]: [OrderStatus.SHIPPED, OrderStatus.DELIVERED],
			[OrderStatus.DELIVERED]: [OrderStatus.RETURN_REQUESTED, OrderStatus.PARTIALLY_RETURN_REQUESTED],
			[OrderStatus.PARTIALLY_DELIVERED]: [OrderStatus.DELIVERED],
			[OrderStatus.CANCELLED]: [],
			[OrderStatus.RETURN_REQUESTED]: [OrderStatus.RETURNED, OrderStatus.PARTIAL_RETURNED],
			[OrderStatus.PARTIALLY_RETURN_REQUESTED]: [OrderStatus.PARTIAL_RETURNED, OrderStatus.RETURNED],
			[OrderStatus.RETURNED]: [OrderStatus.REFUNDED, OrderStatus.PARTIAL_REFUNDED],
			[OrderStatus.PARTIAL_RETURNED]: [OrderStatus.PARTIAL_REFUNDED, OrderStatus.REFUNDED],
			[OrderStatus.REFUNDED]: [],
			[OrderStatus.PARTIAL_REFUNDED]: [OrderStatus.REFUNDED],
		};

		return (allowed[from] ?? []).includes(to);
	}

	public async adminUpdateOrder(input: AdminOrderUpdate, adminId: Types.ObjectId): Promise<AdminOrder> {
		if (!input?._id) throw new BadRequestException(Message.BAD_REQUEST);

		const order = await this.orderModel.findOne({ _id: input._id, isDeleted: false });
		if (!order) throw new NotFoundException(Message.ORDER_NOT_FOUND);

		// status change
		if (input.orderStatus) {
			const from = order.orderStatus as OrderStatus;
			const to = input.orderStatus as OrderStatus;

			if (from !== to && !this.canAdminTransition(from, to)) {
				throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
			}

			order.orderStatus = to;
		}

		// admin note -> store as history array
		if (typeof input.adminNote === 'string' && input.adminNote.trim()) {
			if (!Array.isArray(order.adminNotes)) order.adminNotes = [];
			order.adminNotes.push({
				note: input.adminNote.trim(),
				adminId,
				createdAt: new Date(),
			});
		}

		await order.save();

		return order as AdminOrder;
	}
}
