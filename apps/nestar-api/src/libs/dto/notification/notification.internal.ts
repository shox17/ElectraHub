import { Types } from 'mongoose';
import { NotificationGroup, NotificationType } from '../../enums/notification.enum';

export class CreateNotificationDto {
	notificationType: NotificationType;
	notificationGroup: NotificationGroup;

	notificationTitle: string;
	notificationDesc?: string | null;

	authorId: Types.ObjectId;
	receiverId: Types.ObjectId;

	productId?: Types.ObjectId | null;
	articleId?: Types.ObjectId | null;
	orderId?: Types.ObjectId | null;

	dedupeKey?: string | null;
}
