import { Field, InputType, Int } from '@nestjs/graphql';
import { IsEnum, IsMongoId, IsNotEmpty, IsOptional, Min } from 'class-validator';
import { NotificationGroup, NotificationStatus, NotificationType } from '../../enums/notification.enum';
import { Direction } from '../../enums/common.enum';
import { Types } from 'mongoose';

/**
 * Inbox query
 */
@InputType()
class NotificationSearch {
	@IsOptional()
	@IsEnum(NotificationStatus)
	@Field(() => NotificationStatus, { nullable: true })
	notificationStatus?: NotificationStatus;

	@IsOptional()
	@Field(() => Boolean, { nullable: true })
	isArchived?: boolean;

	@IsOptional()
	@Field(() => Boolean, { nullable: true })
	unreadOnly?: boolean;

	@IsOptional()
	@IsEnum(NotificationType)
	@Field(() => NotificationType, { nullable: true })
	notificationType?: NotificationType;

	@IsOptional()
	@IsEnum(NotificationGroup)
	@Field(() => NotificationGroup, { nullable: true })
	notificationGroup?: NotificationGroup;
}

@InputType()
export class NotificationsInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => NotificationSearch)
	search: NotificationSearch;
}

@InputType()
export class MarkNotificationReadInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	notificationId: Types.ObjectId;
}

@InputType()
export class ArchiveNotificationInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	notificationId: Types.ObjectId;
}

@InputType()
export class DeleteNotificationInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	notificationId: Types.ObjectId;
}

@InputType()
export class UnarchiveNotificationInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	notificationId: Types.ObjectId;
}
