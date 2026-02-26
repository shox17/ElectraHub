// src/components/notification/notification.resolver.ts
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Types } from 'mongoose';

import { NotificationService } from './notification.service';

import { Notification, Notifications } from '../../libs/dto/notification/notification';

import { AuthGuard } from '../auth/guards/auth.guard';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import {
	ArchiveNotificationInput,
	MarkNotificationReadInput,
	NotificationsInquiry,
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
}
