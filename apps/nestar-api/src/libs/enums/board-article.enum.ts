import { registerEnumType } from '@nestjs/graphql';

export enum BoardArticleCategory {
	FREE = 'FREE', // general posts (keep if you want)
	DEALS = 'DEALS', // hot deals, promotions
	REVIEW = 'REVIEW', // product reviews
	QNA = 'QNA', // questions & answers
	GUIDE = 'GUIDE', // buying guides (e.g., “Best laptops for students”)
	NEWS = 'NEWS', // tech news (keep)
}
registerEnumType(BoardArticleCategory, {
	name: 'BoardArticleCategory',
});

export enum ArticleGroup {
	GENERAL = 'GENERAL',
	PRODUCT = 'PRODUCT',
	SHOP = 'SHOP',
}
registerEnumType(ArticleGroup, {
	name: 'ArticleGroup',
});

export enum BoardArticleStatus {
	ACTIVE = 'ACTIVE',
	DELETE = 'DELETE',
}
registerEnumType(BoardArticleStatus, {
	name: 'BoardArticleStatus',
});
