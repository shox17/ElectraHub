import { registerEnumType } from '@nestjs/graphql';

export enum CommentStatus {
	ACTIVE = 'ACTIVE',
	DELETE = 'DELETE',
}
registerEnumType(CommentStatus, {
	name: 'CommentStatus',
});

export enum CommentGroup {
	MEMBER = 'MEMBER', // reviews for members
	ARTICLE = 'ARTICLE', // community posts
	PRODUCT = 'PRODUCT', // product reviews
}
registerEnumType(CommentGroup, {
	name: 'CommentGroup',
});
