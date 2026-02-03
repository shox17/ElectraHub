import { Field, InputType, Int } from '@nestjs/graphql';
import { IsEnum, IsIn, IsNotEmpty, IsOptional, Length, Min } from 'class-validator';
import { Types } from 'mongoose';
import { ArticleGroup, BoardArticleCategory, BoardArticleStatus } from '../../enums/board-article.enum';
import { Direction } from '../../enums/common.enum';
import { availableBoardArticleSorts } from '../../config';

/* =========================================================
   INPUT — CREATE BOARD ARTICLE
========================================================= */

@InputType()
export class BoardArticleInput {
	@IsNotEmpty()
	@IsEnum(BoardArticleCategory)
	@Field(() => BoardArticleCategory)
	articleCategory: BoardArticleCategory;

	@IsNotEmpty()
	@IsEnum(ArticleGroup)
	@Field(() => ArticleGroup)
	articleGroup: ArticleGroup;

	// When articleGroup is PRODUCT/SHOP, this must be provided
	@IsOptional()
	@Field(() => String, { nullable: true })
	articleRefId?: Types.ObjectId;

	@IsNotEmpty()
	@Length(3, 80)
	@Field(() => String)
	articleTitle: string;

	// reviews/guides need long text
	@IsNotEmpty()
	@Length(3, 5000)
	@Field(() => String)
	articleContent: string;

	@IsOptional()
	@Length(0, 300)
	@Field(() => String, { nullable: true })
	articleImage?: string;

	@IsOptional()
	@Field(() => [String], { nullable: true })
	articleTags?: string[];

	// set by service from auth context
	memberId?: Types.ObjectId;
}

/* =========================================================
   INPUT — LIST (PUBLIC)
========================================================= */

@InputType()
class BAISearch {
	@IsOptional()
	@Field(() => BoardArticleCategory, { nullable: true })
	articleCategory?: BoardArticleCategory;

	@IsOptional()
	@Field(() => ArticleGroup, { nullable: true })
	articleGroup?: ArticleGroup;

	// for “product reviews page”
	@IsOptional()
	@Field(() => String, { nullable: true })
	articleRefId?: Types.ObjectId;

	@IsOptional()
	@Field(() => [String], { nullable: true })
	tags?: string[];

	@IsOptional()
	@Field(() => String, { nullable: true })
	text?: string;

	// allow filtering by author
	@IsOptional()
	@Field(() => String, { nullable: true })
	memberId?: Types.ObjectId;
}

@InputType()
export class BoardArticlesInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableBoardArticleSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => BAISearch)
	search: BAISearch;
}

/* =========================================================
   INPUT — LIST (ADMIN)
========================================================= */

@InputType()
class ABAISearch {
	@IsOptional()
	@Field(() => BoardArticleStatus, { nullable: true })
	articleStatus?: BoardArticleStatus;

	@IsOptional()
	@Field(() => BoardArticleCategory, { nullable: true })
	articleCategory?: BoardArticleCategory;

	@IsOptional()
	@Field(() => ArticleGroup, { nullable: true })
	articleGroup?: ArticleGroup;
}

@InputType()
export class AllBoardArticlesInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableBoardArticleSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => ABAISearch)
	search: ABAISearch;
}
