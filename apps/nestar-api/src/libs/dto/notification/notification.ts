import { Field, Int, ObjectType } from '@nestjs/graphql';
import { NotificationGroup, NotificationStatus, NotificationType } from '../../enums/notification.enum';
import mongoose from 'mongoose';
import { Member, TotalCounter } from '../member/member';

@ObjectType()
export class Notification {
	@Field(() => String)
	_id: mongoose.ObjectId;

	@Field(() => NotificationType)
	notificationType: NotificationType;

	@Field(() => NotificationGroup)
	notificationGroup: NotificationGroup;

	@Field(() => NotificationStatus)
	notificationStatus: NotificationStatus;

	@Field(() => String)
	notificationTitle: string;

	@Field(() => String, { nullable: true })
	notificationDesc?: string;

	@Field(() => String)
	authorId: mongoose.ObjectId;

	@Field(() => String)
	receiverId: mongoose.ObjectId;

	@Field(() => String, { nullable: true })
	productId?: mongoose.ObjectId;

	@Field(() => String, { nullable: true })
	articleId?: mongoose.ObjectId;

	@Field(() => String, { nullable: true })
	orderId?: mongoose.ObjectId;

	@Field(() => Date, { nullable: true })
	readAt?: Date;

	@Field(() => Boolean)
	isArchived: boolean;

	@Field(() => Date, { nullable: true })
	deletedAt?: Date;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** from aggregation */

	@Field(() => Member, { nullable: true })
	authorData?: Member;
}

@ObjectType()
export class Notifications {
	@Field(() => [Notification])
	list: Notification[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}

@ObjectType()
export class UnreadNotificationCount {
	@Field(() => Int)
	count: number;
}
