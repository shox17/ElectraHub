import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CommentService } from './comment.service';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { CommentInput, CommentsInquiry } from '../../libs/dto/comment/comment.input';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { Types } from 'mongoose';
import { CommentUpdate } from '../../libs/dto/comment/comment.update';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { WithoutGuard } from '../auth/guards/without.guard';
import { Comments, Comment } from '../../libs/dto/comment/comment';
import { Roles } from '../auth/decorators/roles.decorator';
import { MemberType } from '../../libs/enums/member.enum';
import { RolesGuard } from '../auth/guards/roles.guard';

@Resolver()
export class CommentResolver {
	constructor(private readonly commentService: CommentService) {}

	/* =========================
      CREATE
    ========================= */

	@UseGuards(AuthGuard)
	@Mutation(() => Comment)
	async createComment(
		@Args('input') input: CommentInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Comment> {
		input.commentRefId = shapeIntoMongoObjectId(input.commentRefId);

		if (input.parentId) {
			input.parentId = shapeIntoMongoObjectId(input.parentId);
		}

		return this.commentService.createComment(memberId, input);
	}

	/* =========================
      UPDATE (OWNER)
    ========================= */

	@UseGuards(AuthGuard)
	@Mutation(() => Comment)
	async updateComment(
		@Args('input') input: CommentUpdate,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Comment> {
		input._id = shapeIntoMongoObjectId(input._id);
		return this.commentService.updateComment(memberId, input);
	}

	/* =========================
      LIST (PUBLIC, OPTIONAL AUTH)
    ========================= */

	@UseGuards(WithoutGuard)
	@Query(() => Comments)
	async getComments(
		@Args('input') input: CommentsInquiry,
		@AuthMember('_id') memberId: Types.ObjectId | null,
	): Promise<Comments> {
		input.search.commentRefId = shapeIntoMongoObjectId(input.search.commentRefId) as Types.ObjectId;

		if (input.search.parentId) {
			input.search.parentId = shapeIntoMongoObjectId(input.search.parentId) as Types.ObjectId;
		}

		return this.commentService.getComments(memberId, input);
	}

	/* =========================
      ADMIN: HARD REMOVE
    ========================= */

	@Roles(MemberType.ADMIN)
	@UseGuards(AuthGuard, RolesGuard)
	@Mutation(() => Comment)
	async removeCommentByAdmin(@Args('commentId') commentIdStr: string): Promise<Comment> {
		const commentId = shapeIntoMongoObjectId(commentIdStr);
		return this.commentService.removeCommentByAdmin(commentId);
	}
}
