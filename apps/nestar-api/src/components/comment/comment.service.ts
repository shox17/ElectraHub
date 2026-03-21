import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { MemberService } from '../member/member.service';
import { ProductService } from '../product/product.service';
import { BoardArticleService } from '../board-article/board-article.service';

import { CommentInput, CommentsInquiry } from '../../libs/dto/comment/comment.input';
import { CommentUpdate } from '../../libs/dto/comment/comment.update';
import { Comments, Comment } from '../../libs/dto/comment/comment';

import { Direction, Message } from '../../libs/enums/common.enum';
import { CommentGroup, CommentStatus } from '../../libs/enums/comment.enum';

import { lookupMember } from '../../libs/config';
import { T } from '../../libs/types/common';
import { NotificationService } from '../notification/notification.service';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';

@Injectable()
export class CommentService {
	constructor(
		@InjectModel('Comment') private readonly commentModel: Model<Comment>,
		private readonly memberService: MemberService,
		private readonly productService: ProductService,
		private readonly boardArticleService: BoardArticleService,
		private readonly notificationService: NotificationService,
	) {}

	/* =========================
      CREATE
    ========================= */

	async createComment(memberId: Types.ObjectId, input: CommentInput): Promise<Comment> {
		try {
			input.memberId = memberId;

			const created = await this.commentModel.create(input);

			// stats (+1)
			await this.bumpCommentCounter(input.commentGroup, input.commentRefId, +1);

			// notification (COMMENT)
			await this.createCommentNotification(memberId, input);

			return created as Comment;
		} catch (err: any) {
			throw new BadRequestException(Message.CREATE_FAILED);
		}
	}

	/* =========================
      UPDATE (OWNER)
    ========================= */

	async updateComment(memberId: Types.ObjectId, input: CommentUpdate): Promise<Comment> {
		const updated = await this.commentModel
			.findOneAndUpdate(
				{
					_id: input._id,
					memberId,
					commentStatus: CommentStatus.ACTIVE,
				},
				{ $set: input },
				{ new: true },
			)
			.exec();

		if (!updated) throw new NotFoundException(Message.UPDATE_FAILED);
		return updated as Comment;
	}

	/* =========================
      LIST (PUBLIC, OPTIONAL AUTH)
    ========================= */

	async getComments(memberId: Types.ObjectId | null, input: CommentsInquiry): Promise<Comments> {
		const { page, limit } = input;
		const { commentRefId, commentGroup, parentId } = input.search;

		const match: T = {
			commentRefId,
			commentGroup,
			commentStatus: CommentStatus.ACTIVE,
		};

		// thread support: top-level vs replies
		if (parentId) {
			match.parentId = parentId;
		} else {
			match.parentId = null;
		}

		const sortDirection = input?.direction === Direction.DESC ? -1 : 1;
		const sortField = input?.sort ?? 'createdAt';
		const sort: T = { [sortField]: sortDirection };

		const result = await this.commentModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$graphLookup: {
						from: 'comments',
						startWith: '$_id',
						connectFromField: '_id',
						connectToField: 'parentId',
						maxDepth: 10,
						as: 'replies',
					},
				},
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							// 1. 최상위 댓글 작성자 정보 가져오기 및 Unwind
							// 1. Fetch top-level comment author info and Unwind
							lookupMember,
							{ $unwind: '$memberData' },

							// 2. 답글(replies) 배열 내의 각 memberId에 대해 작성자 정보 Join
							// 2. Join author info for each memberId within the replies array
							{
								$lookup: {
									from: 'members',
									localField: 'replies.memberId',
									foreignField: '_id',
									as: 'replyMembers',
								},
							},

							// 3. replies 배열을 재구성하여 memberData를 객체로 포함 ($unwind 효과)
							// 3. Reconstruct replies array to include memberData as an object (Unwind effect)
							{
								$addFields: {
									replies: {
										$map: {
											input: '$replies',
											as: 'reply',
											in: {
												$mergeObjects: [
													'$$reply',
													{
														memberData: {
															$arrayElemAt: [
																{
																	$filter: {
																		input: '$replyMembers',
																		as: 'm',
																		cond: { $eq: ['$$m._id', '$$reply.memberId'] },
																	},
																},
																0,
															],
														},
													},
												],
											},
										},
									},
								},
							},
							// 4. 불필요한 임시 필드 제거
							// 4. Remove unnecessary temporary fields
							{ $project: { replyMembers: 0 } },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result[0] as Comments;
	}

	/* =========================
      ADMIN: HARD REMOVE
      - optional: decrement stats only if comment was ACTIVE
    ========================= */

	async removeCommentByAdmin(commentId: Types.ObjectId): Promise<Comment> {
		// find first so we know which counter to decrement
		const existing = await this.commentModel.findById(commentId).lean().exec();
		if (!existing) throw new NotFoundException(Message.NO_DATA_FOUND);

		const removed = await this.commentModel.findByIdAndDelete(commentId).exec();
		if (!removed) throw new InternalServerErrorException(Message.REMOVE_FAILED);

		// 2. 해당 댓글을 부모로 가진 모든 자식 댓글들도 삭제 (Delete all children referencing this parent)
		await this.commentModel.deleteMany({ parentId: commentId }).exec();

		// decrement stats only if it was ACTIVE
		if (existing.commentStatus === CommentStatus.ACTIVE) {
			await this.bumpCommentCounter(existing.commentGroup, existing.commentRefId, -1);
		}

		return removed as Comment;
	}

	/* =========================
      INTERNAL: COUNTER EDITOR
    ========================= */

	private async bumpCommentCounter(group: CommentGroup, refId: Types.ObjectId, modifier: number): Promise<void> {
		switch (group) {
			case CommentGroup.PRODUCT:
				await this.productService.productStatsEditor({
					_id: refId,
					targetKey: 'productComments',
					modifier,
				});
				return;

			case CommentGroup.ARTICLE:
				await this.boardArticleService.boardArticleStatsEditor({
					_id: refId,
					targetKey: 'articleComments',
					modifier,
				});
				return;

			case CommentGroup.MEMBER:
				await this.memberService.memberStatsEditor({
					_id: refId,
					targetKey: 'memberComments',
					modifier,
				});
				return;

			default:
				throw new InternalServerErrorException(Message.SOMETHING_WENT_WRONG);
		}
	}

	private async createCommentNotification(authorId: Types.ObjectId, input: CommentInput) {
		// receiver depends on where the comment was made
		let receiverId = null;

		if (input.commentGroup === CommentGroup.MEMBER) {
			// profile owner is the refId itself
			receiverId = input.commentRefId;
		} else if (input.commentGroup === CommentGroup.PRODUCT) {
			// notify product owner
			const product = await this.productService.getProduct(null, input.commentRefId);
			receiverId = product?.memberId ?? null;
		} else if (input.commentGroup === CommentGroup.ARTICLE) {
			// notify article owner
			const article = await this.boardArticleService.getBoardArticle(null, input.commentRefId);
			receiverId = article?.memberId ?? null;
		}

		if (!receiverId) return;

		// don’t notify self
		if (receiverId.toString() === authorId.toString()) return;

		await this.notificationService.createEventNotification({
			notificationType: NotificationType.COMMENT,
			notificationGroup:
				input.commentGroup === CommentGroup.MEMBER
					? NotificationGroup.MEMBER
					: input.commentGroup === CommentGroup.PRODUCT
						? NotificationGroup.PRODUCT
						: NotificationGroup.ARTICLE,

			authorId: authorId,
			receiverId: receiverId,

			notificationTitle: input.commentGroup === CommentGroup.MEMBER ? 'New comment on your profile' : 'New comment',

			notificationDesc: input.commentContent?.slice(0, 120) ?? null,

			// targets (only for product/article)
			productId: input.commentGroup === CommentGroup.PRODUCT ? input.commentRefId : null,
			articleId: input.commentGroup === CommentGroup.ARTICLE ? input.commentRefId : null,
		});
	}
}
