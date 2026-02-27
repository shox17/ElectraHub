import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CreateNotificationDto } from '../../libs/dto/notification/notification.internal';
import { NotificationGroup, NotificationStatus, NotificationType } from '../../libs/enums/notification.enum';
import { Direction, Message } from '../../libs/enums/common.enum';
import { T } from '../../libs/types/common';
import { Notifications, Notification, UnreadNotificationCount } from '../../libs/dto/notification/notification';
import {
	ArchiveNotificationInput,
	DeleteNotificationInput,
	MarkNotificationReadInput,
	NotificationsInquiry,
	UnarchiveNotificationInput,
} from '../../libs/dto/notification/notification.input';
import { lookupNotificationAuthor } from '../../libs/config';
import { SocketGateway } from '../../socket/socket.gateway';

@Injectable()
export class NotificationService {
	constructor(
		@InjectModel('Notification') private readonly notificationModel: Model<Notification>,
		private readonly socketGateway: SocketGateway,
	) {}

	// =========================================================
	// EVENT NOTIFICATION CREATION (CORE BRAIN)
	// =========================================================
	async createEventNotification(dto: CreateNotificationDto) {
		// BASIC VALIDATION
		if (!dto.notificationType) throw new BadRequestException('notificationType required');
		if (!dto.notificationGroup) throw new BadRequestException('notificationGroup required');
		if (!dto.authorId) throw new BadRequestException('authorId required');
		if (!dto.receiverId) throw new BadRequestException('receiverId required');
		if (!dto.notificationTitle) throw new BadRequestException('notificationTitle required');

		// PREVENT SELF NOTIFY
		if (dto.authorId.toString() === dto.receiverId.toString()) return null;

		// TYPE ↔ GROUP VALIDATION
		const allowed: Record<NotificationType, NotificationGroup[]> = {
			[NotificationType.COMMENT]: [NotificationGroup.ARTICLE, NotificationGroup.PRODUCT, NotificationGroup.MEMBER],
			[NotificationType.LIKE]: [NotificationGroup.ARTICLE, NotificationGroup.PRODUCT, NotificationGroup.MEMBER],
			[NotificationType.FOLLOW]: [NotificationGroup.MEMBER],
			[NotificationType.ORDER]: [NotificationGroup.ORDER],
		};

		if (!(allowed[dto.notificationType] ?? []).includes(dto.notificationGroup))
			throw new BadRequestException('Invalid type/group pair');

		// TARGET VALIDATION
		const hasProduct = !!dto.productId;
		const hasArticle = !!dto.articleId;
		const hasOrder = !!dto.orderId;

		const targetCount = [hasProduct, hasArticle, hasOrder].filter(Boolean).length;
		if (targetCount > 1) throw new BadRequestException('Only one target allowed');

		switch (dto.notificationGroup) {
			case NotificationGroup.PRODUCT:
				if (!hasProduct) throw new BadRequestException('PRODUCT notification must include productId');
				break;
			case NotificationGroup.ARTICLE:
				if (!hasArticle) throw new BadRequestException('ARTICLE notification must include articleId');
				break;
			case NotificationGroup.ORDER:
				if (!hasOrder) throw new BadRequestException('ORDER notification must include orderId');
				break;
			case NotificationGroup.MEMBER:
				// no required target
				break;
		}

		// BUILD DEDUPE KEY
		let dedupeKey = dto.dedupeKey ?? null;

		if (!dedupeKey) {
			switch (dto.notificationType) {
				case NotificationType.FOLLOW:
					dedupeKey = `FOLLOW:${dto.authorId}:${dto.receiverId}`;
					break;

				case NotificationType.LIKE:
					if (dto.productId) dedupeKey = `LIKE:PRODUCT:${dto.productId}:${dto.authorId}:${dto.receiverId}`;
					if (dto.articleId) dedupeKey = `LIKE:ARTICLE:${dto.articleId}:${dto.authorId}:${dto.receiverId}`;
					if (dto.notificationGroup === NotificationGroup.MEMBER) {
						dedupeKey = `LIKE:MEMBER:${dto.receiverId}:${dto.authorId}`;
					}
					break;

				case NotificationType.ORDER:
					if (dto.orderId) dedupeKey = `ORDER:${dto.orderId}:${dto.receiverId}`;
					break;

				case NotificationType.COMMENT:
					dedupeKey = null;
					break;
			}
		}

		// BUILD PAYLOAD
		const payload = {
			notificationType: dto.notificationType,
			notificationGroup: dto.notificationGroup,
			notificationStatus: NotificationStatus.UNREAD,

			notificationTitle: dto.notificationTitle,
			notificationDesc: dto.notificationDesc ?? null,

			authorId: dto.authorId,
			receiverId: dto.receiverId,

			productId: dto.productId ?? null,
			articleId: dto.articleId ?? null,
			orderId: dto.orderId ?? null,

			readAt: null,
			isArchived: false,
			deletedAt: null,

			dedupeKey,
		};

		// CREATE / UPSERT
		const saved = dedupeKey
			? await this.notificationModel.findOneAndUpdate(
					{ receiverId: payload.receiverId, dedupeKey, deletedAt: null },
					{
						$set: {
							...payload,
							notificationStatus: NotificationStatus.UNREAD,
							readAt: null,
						},
					},
					{ upsert: true, new: true, setDefaultsOnInsert: true },
				)
			: await this.notificationModel.create(payload);

		// REALTIME PUSH (don’t break main request if socket fails)
		try {
			// populate author info for UI (avatar/nickname)
			const enriched = await this.notificationModel
				.findById(saved._id)
				.populate('authorId', 'memberNick memberImage')
				.lean();

			// send to receiver
			this.socketGateway.notifyMember(payload.receiverId, {
				...enriched,
				authorData: enriched?.authorId ?? null,
			});
		} catch (e) {
			console.warn('notification realtime push failed:', e?.message ?? e);
		}

		return saved;
	}

	// =========================================================
	// INBOX QUERIES
	// =========================================================
	async getMyNotifications(memberId: Types.ObjectId, input: NotificationsInquiry): Promise<Notifications> {
		const { page, limit, search } = input;

		const match: T = {
			receiverId: memberId,
			deletedAt: null,
		};

		// default isArchived=false if not provided
		if (typeof search.isArchived === 'boolean') match.isArchived = search.isArchived;
		else match.isArchived = false;

		// filter by status
		if (search.notificationStatus) match.notificationStatus = search.notificationStatus;

		// unreadOnly override
		if (search.unreadOnly === true) match.notificationStatus = NotificationStatus.UNREAD;

		// optional type/group filters
		if (search.notificationType) match.notificationType = search.notificationType;
		if (search.notificationGroup) match.notificationGroup = search.notificationGroup;

		const sortDirection = input?.direction === Direction.ASC ? 1 : -1;
		const sortField = input?.sort ?? 'createdAt';
		const sort: T = { [sortField]: sortDirection };

		const result = await this.notificationModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							lookupNotificationAuthor,
							{ $unwind: { path: '$authorData', preserveNullAndEmptyArrays: true } },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result[0] as Notifications;
	}

	async markNotificationRead(memberId: Types.ObjectId, input: MarkNotificationReadInput): Promise<Notification> {
		const updated: Notification = await this.notificationModel.findOneAndUpdate(
			{
				_id: input.notificationId,
				notificationStatus: NotificationStatus.UNREAD,
				receiverId: memberId,
				deletedAt: null,
			},
			{
				notificationStatus: NotificationStatus.READ,
				readAt: new Date(),
			},
			{ new: true },
		);

		if (!updated) throw new NotFoundException(Message.NO_DATA_FOUND);

		return updated as Notification;
	}

	async markAllNotificationsRead(memberId: Types.ObjectId): Promise<boolean> {
		await this.notificationModel.updateMany(
			{
				receiverId: memberId,
				notificationStatus: NotificationStatus.UNREAD,
				isArchived: false,
				deletedAt: null,
			},
			{
				$set: {
					notificationStatus: NotificationStatus.READ,
					readAt: new Date(),
				},
			},
		);

		return true;
	}

	async archiveNotification(memberId: Types.ObjectId, input: ArchiveNotificationInput): Promise<Notification> {
		const updated = await this.notificationModel.findOneAndUpdate(
			{ _id: input.notificationId, receiverId: memberId, deletedAt: null },
			{ $set: { isArchived: true } },
			{ new: true },
		);

		if (!updated) throw new NotFoundException(Message.NO_DATA_FOUND);

		return updated as Notification;
	}

	async deleteNotification(memberId: Types.ObjectId, input: DeleteNotificationInput): Promise<boolean> {
		const updated = await this.notificationModel.findOneAndUpdate(
			{
				_id: input.notificationId,
				receiverId: memberId,
				deletedAt: null,
			},
			{ $set: { deletedAt: new Date() } },
			{ new: true },
		);

		if (!updated) throw new NotFoundException('Notification not found');
		return true;
	}

	async unreadNotificationCount(memberId: Types.ObjectId): Promise<UnreadNotificationCount> {
		const count = await this.notificationModel.countDocuments({
			receiverId: memberId,
			notificationStatus: NotificationStatus.UNREAD,
			isArchived: false,
			deletedAt: null,
		});

		return { count };
	}

	async unarchiveNotification(memberId: Types.ObjectId, input: UnarchiveNotificationInput): Promise<Notification> {
		const updated = await this.notificationModel.findOneAndUpdate(
			{
				_id: input.notificationId,
				receiverId: memberId,
				deletedAt: null,
			},
			{ $set: { isArchived: false } },
			{ new: true },
		);

		if (!updated) throw new NotFoundException(Message.NO_DATA_FOUND);

		return updated as Notification;
	}
}
