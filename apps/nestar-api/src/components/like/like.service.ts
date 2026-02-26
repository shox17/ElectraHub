import { BadGatewayException, BadRequestException, forwardRef, Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Like, MeLiked } from '../../libs/dto/like/like';
import { LikeInput } from '../../libs/dto/like/like.input';
import { Message } from '../../libs/enums/common.enum';
import { T } from '../../libs/types/common';
import { OrdinaryInquiry } from '../../libs/dto/product/product.input';
import { Products } from '../../libs/dto/product/product';
import { LikeGroup } from '../../libs/enums/like.enum';
import { lookupFavorite } from '../../libs/config';
import { NotificationService } from '../notification/notification.service';
import { ProductService } from '../product/product.service';
import { BoardArticleService } from '../board-article/board-article.service';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';

@Injectable()
export class LikeService {
	constructor(
		@InjectModel('Like') private readonly likeModel: Model<Like>,
		private readonly notificationService: NotificationService,
		@Inject(forwardRef(() => ProductService))
		private readonly productService: ProductService,
		private readonly boardArticleService: BoardArticleService,
	) {}

	public async toggleLike(input: LikeInput): Promise<number> {
		const search: T = { memberId: input.memberId, likeRefId: input.likeRefId, likeGroup: input.likeGroup },
			exist = await this.likeModel.findOne(search).exec();
		let modifier = 1;
		if (exist) {
			await this.likeModel.findOneAndDelete(search).exec();
			modifier = -1;
		} else {
			try {
				await this.likeModel.create(input);
			} catch (err) {
				console.log('Error, Service.model:', err.message);
				throw new BadRequestException(Message.CREATE_FAILED);
			}
		}

		// only notify when LIKE is created (not when unliked)
		if (modifier === 1) {
			await this.createLikeNotification(input.memberId, input.likeGroup, input.likeRefId);
		}

		return modifier;
	}

	private async createLikeNotification(actorId: Types.ObjectId, group: LikeGroup, refId: Types.ObjectId) {
		let receiverId = null;

		if (group === LikeGroup.MEMBER) {
			receiverId = refId;
		} else if (group === LikeGroup.PRODUCT) {
			const product = await this.productService.getProduct(null, refId);
			receiverId = product?.memberId ?? null;
		} else if (group === LikeGroup.ARTICLE) {
			const article = await this.boardArticleService.getBoardArticle(null, refId);
			receiverId = article?.memberId ?? null;
		}

		if (!receiverId) return;
		if (receiverId.toString() === actorId.toString()) return; // don’t notify self

		await this.notificationService.createEventNotification({
			notificationType: NotificationType.LIKE,
			notificationGroup:
				group === LikeGroup.MEMBER
					? NotificationGroup.MEMBER
					: group === LikeGroup.PRODUCT
						? NotificationGroup.PRODUCT
						: NotificationGroup.ARTICLE,

			authorId: actorId,
			receiverId: receiverId,

			notificationTitle:
				group === LikeGroup.MEMBER
					? 'Someone liked your profile'
					: group === LikeGroup.PRODUCT
						? 'Someone liked your product'
						: 'Someone liked your article',

			notificationDesc: null,

			// targets (only for product/article)
			productId: group === LikeGroup.PRODUCT ? refId : null,
			articleId: group === LikeGroup.ARTICLE ? refId : null,
		});
	}

	public async checkLikeExistence(input: LikeInput): Promise<MeLiked[]> {
		const { memberId, likeRefId, likeGroup } = input;
		const result = await this.likeModel
			.findOne({ memberId: memberId, likeRefId: likeRefId, likeGroup: likeGroup })
			.exec();
		return result ? [{ memberId: memberId, likeRefId: likeRefId, likeGroup: likeGroup, myFavorite: true }] : [];
	}

	public async getFavoriteProducts(memberId: Types.ObjectId, input: OrdinaryInquiry): Promise<Products> {
		const { page, limit } = input;
		const match: T = { likeGroup: LikeGroup.PRODUCT, memberId: memberId };
		const data: T = await this.likeModel
			.aggregate([
				{ $match: match },
				{ $sort: { updatedAt: -1 } },
				{
					$lookup: {
						from: 'products',
						localField: 'likeRefId',
						foreignField: '_id',
						as: 'favoriteProduct',
					},
				},
				{ $unwind: '$favoriteProduct' },
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							lookupFavorite,
							{ $unwind: '$favoriteProduct.memberData' },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		const result: Products = { list: [], metaCounter: data[0].metaCounter };
		result.list = data[0].list.map((ele) => ele.favoriteProduct);

		return result;
	}
}
