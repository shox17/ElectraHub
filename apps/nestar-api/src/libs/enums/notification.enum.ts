import { registerEnumType } from '@nestjs/graphql';

/**
 * WHAT happened (event)
 */
export enum NotificationType {
	COMMENT = 'COMMENT',
	FOLLOW = 'FOLLOW',
	LIKE = 'LIKE',
	ORDER = 'ORDER',
}

registerEnumType(NotificationType, {
	name: 'NotificationType',
	description: 'Event that triggered the notification',
});

/**
 * WHERE it happened (domain)
 */
export enum NotificationGroup {
	MEMBER = 'MEMBER',
	PRODUCT = 'PRODUCT',
	ARTICLE = 'ARTICLE',
	ORDER = 'ORDER',
}

registerEnumType(NotificationGroup, {
	name: 'NotificationGroup',
	description: 'Domain group associated with the notification',
});

/**
 * Inbox read state
 */
export enum NotificationStatus {
	UNREAD = 'UNREAD',
	READ = 'READ',
}

registerEnumType(NotificationStatus, {
	name: 'NotificationStatus',
	description: 'Read state of the notification',
});
