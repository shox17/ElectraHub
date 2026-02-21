// src/modules/cs/dto/notice.update.ts
import { Field, InputType, Int } from '@nestjs/graphql';
import { IsEnum, IsNotEmpty, IsOptional, Length, Min } from 'class-validator';
import { Types } from 'mongoose';

import { NoticeCategory, NoticeStatus } from '../../enums/notice.enum';

/* =========================================================
   INPUT — UPDATE NOTICE (ADMIN)
========================================================= */

@InputType()
export class NoticeUpdate {
	@IsNotEmpty()
	@Field(() => String)
	_id: Types.ObjectId;

	@IsOptional()
	@IsEnum(NoticeCategory)
	@Field(() => NoticeCategory, { nullable: true })
	noticeCategory?: NoticeCategory;

	@IsOptional()
	@IsEnum(NoticeStatus)
	@Field(() => NoticeStatus, { nullable: true })
	noticeStatus?: NoticeStatus;

	@IsOptional()
	@Length(3, 120)
	@Field(() => String, { nullable: true })
	noticeTitle?: string;

	@IsOptional()
	@Length(3, 10000)
	@Field(() => String, { nullable: true })
	noticeContent?: string;

	@IsOptional()
	@Field(() => Boolean, { nullable: true })
	isPinned?: boolean;

	@IsOptional()
	@Min(0)
	@Field(() => Int, { nullable: true })
	displayOrder?: number;
}
