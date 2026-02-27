// src/components/notification/notification.resolver.ts
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Types } from 'mongoose';

import { NotificationService } from './notification.service';

import { Notification, Notifications, UnreadNotificationCount } from '../../libs/dto/notification/notification';

import { AuthGuard } from '../auth/guards/auth.guard';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import {
	ArchiveNotificationInput,
	DeleteNotificationInput,
	MarkNotificationReadInput,
	NotificationsInquiry,
	UnarchiveNotificationInput,
} from '../../libs/dto/notification/notification.input';

@Resolver(() => Notification)
export class NotificationResolver {
	constructor(private readonly notificationService: NotificationService) {}

	/* =========================================================
		INBOX (ALL MEMBER TYPES)
	========================================================= */

	@UseGuards(AuthGuard)
	@Query(() => Notifications)
	async getMyNotifications(
		@Args('input') input: NotificationsInquiry,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Notifications> {
		return await this.notificationService.getMyNotifications(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Notification)
	async markNotificationRead(
		@Args('input') input: MarkNotificationReadInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Notification> {
		return await this.notificationService.markNotificationRead(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Boolean)
	async markAllNotificationsRead(@AuthMember('_id') memberId: Types.ObjectId): Promise<boolean> {
		return this.notificationService.markAllNotificationsRead(memberId);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Notification)
	async archiveNotification(
		@Args('input') input: ArchiveNotificationInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Notification> {
		return await this.notificationService.archiveNotification(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Boolean)
	async deleteNotification(
		@Args('input') input: DeleteNotificationInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<boolean> {
		return await this.notificationService.deleteNotification(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Query(() => UnreadNotificationCount)
	async unreadNotificationCount(@AuthMember('_id') memberId: Types.ObjectId): Promise<UnreadNotificationCount> {
		return await this.notificationService.unreadNotificationCount(memberId);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Notification)
	async unarchiveNotification(
		@Args('input') input: UnarchiveNotificationInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Notification> {
		return await this.notificationService.unarchiveNotification(memberId, input);
	}
}
