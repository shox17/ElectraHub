// src/modules/cs/dto/notice.type.ts
import { Field, Int, ObjectType } from '@nestjs/graphql';
import { TotalCounter } from '../member/member';
import { NoticeCategory, NoticeStatus } from '../../enums/notice.enum';
import mongoose, { ObjectId } from 'mongoose';

@ObjectType()
export class Notice {
	@Field(() => String)
	_id: mongoose.ObjectId;

	@Field(() => NoticeCategory)
	noticeCategory: NoticeCategory;

	@Field(() => NoticeStatus)
	noticeStatus: NoticeStatus;

	@Field(() => String)
	noticeTitle: string;

	@Field(() => String)
	noticeContent: string;

	@Field(() => Boolean)
	isPinned: boolean;

	@Field(() => Int)
	displayOrder: number;

	@Field(() => String)
	authorId: ObjectId;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;
}

@ObjectType()
export class Notices {
	@Field(() => [Notice])
	list: Notice[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}
