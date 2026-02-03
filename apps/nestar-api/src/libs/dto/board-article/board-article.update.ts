import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, Length } from 'class-validator';
import { BoardArticleStatus } from '../../enums/board-article.enum';
import { Types } from 'mongoose';

/* =========================================================
   INPUT — UPDATE ARTICLE
   (no memberId here; ownership enforced in service)
========================================================= */

@InputType()
export class BoardArticleUpdate {
	@IsNotEmpty()
	@Field(() => String)
	_id: Types.ObjectId;

	@IsOptional()
	@Field(() => BoardArticleStatus, { nullable: true })
	articleStatus?: BoardArticleStatus;

	@IsOptional()
	@Length(3, 80)
	@Field(() => String, { nullable: true })
	articleTitle?: string;

	@IsOptional()
	@Length(3, 5000)
	@Field(() => String, { nullable: true })
	articleContent?: string;

	@IsOptional()
	@Length(0, 300)
	@Field(() => String, { nullable: true })
	articleImage?: string;

	@IsOptional()
	@Field(() => [String], { nullable: true })
	articleTags?: string[];
}
