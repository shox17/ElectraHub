import { Schema } from 'mongoose';
import { NotificationGroup, NotificationStatus, NotificationType } from '../libs/enums/notification.enum';

const NotificationSchema = new Schema(
	{
		/**
		 * WHAT happened
		 */
		notificationType: {
			type: String,
			enum: Object.values(NotificationType),
			required: true,
			index: true,
		},

		/**
		 * WHERE it happened (domain)
		 */
		notificationGroup: {
			type: String,
			enum: Object.values(NotificationGroup),
			required: true,
			index: true,
		},

		/**
		 * Inbox read state
		 */
		notificationStatus: {
			type: String,
			enum: Object.values(NotificationStatus),
			default: NotificationStatus.UNREAD,
			index: true,
		},

		/**
		 * UI message
		 */
		notificationTitle: { type: String, required: true, trim: true, maxlength: 120 },
		notificationDesc: { type: String, default: null, trim: true, maxlength: 500 },

		/**
		 * WHO did it
		 */
		authorId: {
			type: Schema.Types.ObjectId,
			ref: 'Member',
			required: true,
			index: true,
		},

		/**
		 * WHO receives it
		 */
		receiverId: {
			type: Schema.Types.ObjectId,
			ref: 'Member',
			required: true,
			index: true,
		},

		/**
		 * When user read it
		 */
		readAt: { type: Date, default: null },

		/**
		 * Targets (set only one depending on group/type)
		 */
		productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null, index: true },
		articleId: { type: Schema.Types.ObjectId, ref: 'BoardArticle', default: null, index: true },

		// For NotificationType.ORDER
		orderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null, index: true },

		/**
		 * Anti-spam / dedupe key
		 */
		dedupeKey: { type: String, default: null },

		/**
		 * Inbox management
		 * - archive: hide from inbox
		 * - deletedAt: soft delete
		 */
		isArchived: { type: Boolean, default: false, index: true },
		deletedAt: { type: Date, default: null },
	},
	{
		timestamps: true,
		collection: 'notifications',
		versionKey: false,
	},
);

/**
 * Indexes
 */

// fast inbox list (pagination newest first)
NotificationSchema.index({ receiverId: 1, isArchived: 1, deletedAt: 1, createdAt: -1 });

// unread counts / unread filtering
NotificationSchema.index({ receiverId: 1, notificationStatus: 1, isArchived: 1, deletedAt: 1 });

// prevent duplicates per receiver (only when dedupeKey is a string)
NotificationSchema.index(
	{ receiverId: 1, dedupeKey: 1 },
	{
		unique: true,
		partialFilterExpression: { dedupeKey: { $type: 'string' } },
	},
);

// quick lookups by actor + time (optional)
NotificationSchema.index({ authorId: 1, createdAt: -1 });

/**
 * Optional safety: don’t notify self
 * (still enforce in service too)
 */
NotificationSchema.pre('save', function (next) {
	// @ts-ignore
	if (this.authorId?.toString() === this.receiverId?.toString()) {
		return next(new Error('Cannot notify self'));
	}
	next();
});

export default NotificationSchema;
