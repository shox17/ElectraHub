import { BadRequestException, forwardRef, Inject, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { Direction, Message } from './../../libs/enums/common.enum';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { BoardArticle, BoardArticles } from '../../libs/dto/board-article/board-article';
import { MemberService } from '../member/member.service';
import { ViewService } from '../view/view.service';
import {
	AllBoardArticlesInquiry,
	BoardArticleInput,
	BoardArticlesInquiry,
} from '../../libs/dto/board-article/board-article.input';
import { ArticleGroup, BoardArticleStatus } from '../../libs/enums/board-article.enum';
import { StatisticModifier, T } from '../../libs/types/common';
import { BoardArticleUpdate } from '../../libs/dto/board-article/board-article.update';
import { ViewGroup } from '../../libs/enums/view.enum';
import { lookupAuthMemberLiked, lookupMember, shapeIntoMongoObjectId } from '../../libs/config';
import { LikeService } from '../like/like.service';
import { LikeInput } from '../../libs/dto/like/like.input';
import { LikeGroup } from '../../libs/enums/like.enum';

@Injectable()
export class BoardArticleService {
	constructor(
		@InjectModel('BoardArticle') private readonly boardArticleModel: Model<BoardArticle>,
		@Inject(forwardRef(() => MemberService))
		private readonly memberService: MemberService,
		private readonly viewService: ViewService,
		@Inject(forwardRef(() => LikeService))
		private readonly likeService: LikeService,
	) {}

	/* =========================
	  CREATE (AUTH)
	  - seller/user can create
	  - for PRODUCT/SHOP group: articleRefId must be provided (enforced here)
	========================= */

	async createBoardArticle(memberId: Types.ObjectId, input: BoardArticleInput): Promise<BoardArticle> {
		try {
			// electronic shop logic: if article is about a PRODUCT/SHOP it must reference something
			if (
				(input.articleGroup === ArticleGroup.PRODUCT || input.articleGroup === ArticleGroup.SHOP) &&
				!input.articleRefId
			) {
				throw new BadRequestException(Message.BAD_REQUEST);
			}

			// set author from auth context
			input.memberId = memberId;

			const created = await this.boardArticleModel.create(input);

			await this.memberService.memberStatsEditor({
				_id: memberId,
				targetKey: 'memberArticles',
				modifier: 1,
			});

			return created as BoardArticle;
		} catch (err) {
			console.log('Error: Service.model', err.message);
			throw new BadRequestException(Message.CREATE_FAILED);
		}
	}

	/* =========================
	  GET ONE (PUBLIC, OPTIONAL AUTH)
	  - only ACTIVE is readable publicly
	  - if auth: record view + like existence
	========================= */

	async getBoardArticle(authMemberId: Types.ObjectId | null, articleId: Types.ObjectId): Promise<BoardArticle> {
		const search: T = { _id: articleId, articleStatus: BoardArticleStatus.ACTIVE };

		const targetBoardArticle: BoardArticle = await this.boardArticleModel.findOne(search).lean().exec();
		if (!targetBoardArticle) throw new NotFoundException(Message.NO_DATA_FOUND);

		if (authMemberId) {
			// view (unique view logic handled by ViewService)
			const newView = await this.viewService.recordView({
				memberId: authMemberId,
				viewRefId: articleId,
				viewGroup: ViewGroup.ARTICLE,
			});

			if (newView) {
				await this.boardArticleStatsEditor({ _id: articleId, targetKey: 'articleViews', modifier: 1 });
				targetBoardArticle.articleViews = (targetBoardArticle.articleViews ?? 0) + 1;
			}

			// liked?
			targetBoardArticle.meLiked = await this.likeService.checkLikeExistence({
				memberId: authMemberId,
				likeRefId: articleId,
				likeGroup: LikeGroup.ARTICLE,
			});
		}

		// author info
		targetBoardArticle.memberData = await this.memberService.getMember(null, targetBoardArticle.memberId);

		return targetBoardArticle;
	}

	/* =========================
      UPDATE (OWNER)
      - owner can edit title/content/image/tags
      - owner can soft delete by setting status DELETE
    ========================= */

	async updateBoardArticle(memberId: Types.ObjectId, input: BoardArticleUpdate): Promise<BoardArticle> {
		const { _id, articleStatus } = input;

		const search: T = {
			_id,
			memberId,
			articleStatus: BoardArticleStatus.ACTIVE, // only editable while active
		};

		const updated = await this.boardArticleModel.findOneAndUpdate(search, input, { new: true }).exec();
		if (!updated) throw new InternalServerErrorException(Message.UPDATE_FAILED);

		// If user soft-deleted -> decrement stats
		if (articleStatus === BoardArticleStatus.DELETE) {
			await this.memberService.memberStatsEditor({
				_id: memberId,
				targetKey: 'memberArticles',
				modifier: -1,
			});
		}

		return updated as BoardArticle;
	}

	/* =========================
      LIST (PUBLIC, OPTIONAL AUTH)
      - only ACTIVE
      - supports: category, group, refId, tags, text, memberId (author)
    ========================= */

	async getBoardArticles(authMemberId: Types.ObjectId | null, input: BoardArticlesInquiry): Promise<BoardArticles> {
		const s = input.search;

		const match: T = { articleStatus: BoardArticleStatus.ACTIVE };

		if (s.articleCategory) match.articleCategory = s.articleCategory;
		if (s.articleGroup) match.articleGroup = s.articleGroup;
		if (s.articleRefId) match.articleRefId = s.articleRefId;
		if (s.memberId) match.memberId = s.memberId;

		// tags: match any
		if (s.tags?.length) match.articleTags = { $in: s.tags };

		// text: title/content
		if (s.text) {
			const rx = new RegExp(s.text, 'i');
			match.$or = [{ articleTitle: { $regex: rx } }, { articleContent: { $regex: rx } }];
		}

		const sortDirection = input?.direction === Direction.ASC ? 1 : -1;
		const sortField = input?.sort ?? 'createdAt';
		const sort: T = { [sortField]: sortDirection };

		// build list facet pipeline
		const listPipeline: any[] = [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }];

		// if auth, show my like state
		if (authMemberId) {
			listPipeline.push(lookupAuthMemberLiked(authMemberId, LikeGroup.ARTICLE));
		}

		// join author
		listPipeline.push(lookupMember, { $unwind: '$memberData' });

		const result = await this.boardArticleModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: listPipeline,
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result[0] as BoardArticles;
	}

	/* =========================
      LIKE TOGGLE (AUTH)
    ========================= */

	async likeTargetBoardArticle(memberId: Types.ObjectId, articleId: Types.ObjectId): Promise<BoardArticle> {
		const target = await this.boardArticleModel
			.findOne({ _id: articleId, articleStatus: BoardArticleStatus.ACTIVE })
			.exec();

		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const input: LikeInput = {
			memberId,
			likeRefId: articleId,
			likeGroup: LikeGroup.ARTICLE,
		};

		const modifier = await this.likeService.toggleLike(input);

		const updated = await this.boardArticleStatsEditor({
			_id: articleId,
			targetKey: 'articleLikes',
			modifier,
		});

		if (!updated) throw new InternalServerErrorException(Message.SOMETHING_WENT_WRONG);
		return updated as BoardArticle;
	}

	/* =========================
      ADMIN LIST / UPDATE / REMOVE
    ========================= */

	async getAllBoardArticlesByAdmin(input: AllBoardArticlesInquiry): Promise<BoardArticles> {
		const s = input.search;
		const match: T = {};

		if (s.articleStatus) match.articleStatus = s.articleStatus;
		if (s.articleCategory) match.articleCategory = s.articleCategory;
		if (s.articleGroup) match.articleGroup = s.articleGroup;

		const sortDirection = input?.direction === Direction.ASC ? 1 : -1;
		const sortField = input?.sort ?? 'createdAt';
		const sort: T = { [sortField]: sortDirection };

		const result = await this.boardArticleModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [
							{ $skip: (input.page - 1) * input.limit },
							{ $limit: input.limit },
							lookupMember,
							{ $unwind: '$memberData' },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result[0] as BoardArticles;
	}

	async updateBoardArticleByAdmin(input: BoardArticleUpdate): Promise<BoardArticle> {
		const { _id, articleStatus } = input;

		const updated = await this.boardArticleModel
			.findOneAndUpdate({ _id, articleStatus: BoardArticleStatus.ACTIVE }, input, { new: true })
			.exec();
		if (!updated) throw new InternalServerErrorException(Message.UPDATE_FAILED);

		// if admin soft-deletes -> decrement author's counter
		if (articleStatus === BoardArticleStatus.DELETE) {
			await this.memberService.memberStatsEditor({
				_id: updated.memberId,
				targetKey: 'memberArticles',
				modifier: -1,
			});
		}

		return updated as BoardArticle;
	}

	async removeBoardArticleByAdmin(articleId: Types.ObjectId): Promise<BoardArticle> {
		// hard delete only if already soft-deleted (safer)
		const removed = await this.boardArticleModel
			.findOneAndDelete({ _id: articleId, articleStatus: BoardArticleStatus.DELETE })
			.exec();

		if (!removed) throw new InternalServerErrorException(Message.REMOVE_FAILED);
		return removed as BoardArticle;
	}

	/* =========================
      STATS EDITOR
    ========================= */

	async boardArticleStatsEditor(input: StatisticModifier): Promise<BoardArticle> {
		const { _id, targetKey, modifier } = input;

		const updated = await this.boardArticleModel
			.findByIdAndUpdate(_id, { $inc: { [targetKey]: modifier } }, { new: true })
			.exec();

		if (!updated) throw new InternalServerErrorException(Message.UPDATE_FAILED);
		return updated as BoardArticle;
	}
}
