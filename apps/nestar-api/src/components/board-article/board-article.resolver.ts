import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { BoardArticleService } from './board-article.service';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { BoardArticle, BoardArticles } from '../../libs/dto/board-article/board-article';
import {
	AllBoardArticlesInquiry,
	BoardArticleInput,
	BoardArticlesInquiry,
} from '../../libs/dto/board-article/board-article.input';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { Types } from 'mongoose';
import { WithoutGuard } from '../auth/guards/without.guard';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { BoardArticleUpdate } from '../../libs/dto/board-article/board-article.update';
import { Roles } from '../auth/decorators/roles.decorator';
import { MemberType } from '../../libs/enums/member.enum';
import { RolesGuard } from '../auth/guards/roles.guard';

@Resolver()
export class BoardArticleResolver {
	constructor(private readonly boardArticleService: BoardArticleService) {}

	/* =========================
      CREATE
    ========================= */

	@UseGuards(AuthGuard)
	@Mutation(() => BoardArticle)
	async createBoardArticle(
		@Args('input') input: BoardArticleInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<BoardArticle> {
		if (input.articleRefId) {
			input.articleRefId = shapeIntoMongoObjectId(input.articleRefId);
		}
		return this.boardArticleService.createBoardArticle(memberId, input);
	}

	/* =========================
      GET ONE (PUBLIC, OPTIONAL AUTH)
    ========================= */

	@UseGuards(WithoutGuard)
	@Query(() => BoardArticle)
	async getBoardArticle(
		@Args('articleId') articleIdStr: string,
		@AuthMember('_id') memberId: Types.ObjectId | null,
	): Promise<BoardArticle> {
		const articleId = shapeIntoMongoObjectId(articleIdStr);
		return this.boardArticleService.getBoardArticle(memberId, articleId);
	}

	/* =========================
      UPDATE (OWNER)
    ========================= */

	@UseGuards(AuthGuard)
	@Mutation(() => BoardArticle)
	async updateBoardArticle(
		@Args('input') input: BoardArticleUpdate,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<BoardArticle> {
		input._id = shapeIntoMongoObjectId(input._id) as Types.ObjectId;
		return this.boardArticleService.updateBoardArticle(memberId, input);
	}

	/* =========================
      LIST (PUBLIC, OPTIONAL AUTH)
    ========================= */

	@UseGuards(WithoutGuard)
	@Query(() => BoardArticles)
	async getBoardArticles(
		@Args('input') input: BoardArticlesInquiry,
		@AuthMember('_id') memberId: Types.ObjectId | null,
	): Promise<BoardArticles> {
		if (input.search.articleRefId) {
			input.search.articleRefId = shapeIntoMongoObjectId(input.search.articleRefId);
		}
		if (input.search.memberId) {
			input.search.memberId = shapeIntoMongoObjectId(input.search.memberId);
		}

		return this.boardArticleService.getBoardArticles(memberId, input);
	}

	/* =========================
      LIKE (AUTH)
    ========================= */

	@UseGuards(AuthGuard)
	@Mutation(() => BoardArticle)
	async likeTargetBoardArticle(
		@Args('articleId') articleIdStr: string,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<BoardArticle> {
		const articleId = shapeIntoMongoObjectId(articleIdStr);
		return this.boardArticleService.likeTargetBoardArticle(memberId, articleId);
	}

	/* =========================
      ADMIN
    ========================= */

	@Roles(MemberType.ADMIN)
	@UseGuards(AuthGuard, RolesGuard)
	@Query(() => BoardArticles)
	async getAllBoardArticlesByAdmin(@Args('input') input: AllBoardArticlesInquiry): Promise<BoardArticles> {
		return this.boardArticleService.getAllBoardArticlesByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(AuthGuard, RolesGuard)
	@Mutation(() => BoardArticle)
	async updateBoardArticleByAdmin(@Args('input') input: BoardArticleUpdate): Promise<BoardArticle> {
		input._id = shapeIntoMongoObjectId(input._id) as Types.ObjectId;
		return this.boardArticleService.updateBoardArticleByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(AuthGuard, RolesGuard)
	@Mutation(() => BoardArticle)
	async removeBoardArticleByAdmin(@Args('articleId') articleIdStr: string): Promise<BoardArticle> {
		const articleId = shapeIntoMongoObjectId(articleIdStr) as Types.ObjectId;
		return this.boardArticleService.removeBoardArticleByAdmin(articleId);
	}
}
