import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import LikeSchema from '../../schemas/Like.model';
import { LikeService } from './like.service';
import { NotificationModule } from '../notification/notification.module';
import { ProductModule } from '../product/product.module';
import { BoardArticleModule } from '../board-article/board-article.module';

@Module({
	imports: [
		MongooseModule.forFeature([
			{
				name: 'Like',
				schema: LikeSchema,
			},
		]),
		NotificationModule,
		forwardRef(() => ProductModule),
		forwardRef(() => BoardArticleModule),
	],
	providers: [LikeService],
	exports: [LikeService],
})
export class LikeModule {}
