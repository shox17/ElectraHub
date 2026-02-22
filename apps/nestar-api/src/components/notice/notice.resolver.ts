// src/modules/cs/notice.resolver.ts
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Types } from 'mongoose';
import { UseGuards } from '@nestjs/common';

import { NoticeService } from './notice.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Notice, Notices } from '../../libs/dto/notice/notice';
import { AllNoticesInquiry, NoticeInput, NoticesInquiry } from '../../libs/dto/notice/notice.input';
import { MemberType } from '../../libs/enums/member.enum';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { NoticeUpdate } from '../../libs/dto/notice/notice.update';
import { shapeIntoMongoObjectId } from '../../libs/config';

@Resolver()
export class NoticeResolver {
	constructor(private readonly noticeService: NoticeService) {}

	/* =========================================================
	   PUBLIC QUERIES
	========================================================= */

	@Query(() => Notices)
	async getNotices(@Args('input') input: NoticesInquiry): Promise<Notices> {
		return await this.noticeService.getNotices(input);
	}

	@Query(() => Notice)
	async getNotice(@Args('noticeId') noticeStr: string): Promise<Notice> {
		const noticeId = shapeIntoMongoObjectId(noticeStr);
		return await this.noticeService.getNotice(noticeId);
	}

	/* =========================================================
	   ADMIN QUERIES
	========================================================= */

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.ADMIN)
	@Query(() => Notices)
	async adminGetNotices(@Args('input') input: AllNoticesInquiry): Promise<Notices> {
		return await this.noticeService.adminGetNotices(input);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.ADMIN)
	@Query(() => Notice)
	async adminGetNotice(@Args('noticeId') noticeStr: string): Promise<Notice> {
		const noticeId = shapeIntoMongoObjectId(noticeStr);
		return await this.noticeService.adminGetNotice(noticeId);
	}

	/* =========================================================
	   ADMIN MUTATIONS
	========================================================= */

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.ADMIN)
	@Mutation(() => Notice)
	async adminCreateNotice(
		@AuthMember('_id') memberId: Types.ObjectId,
		@Args('input') input: NoticeInput,
	): Promise<Notice> {
		input.authorId = memberId;
		return await this.noticeService.adminCreateNotice(input);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.ADMIN)
	@Mutation(() => Notice)
	async adminUpdateNotice(@Args('input') input: NoticeUpdate): Promise<Notice> {
		input._id = shapeIntoMongoObjectId(input._id);
		return await this.noticeService.adminUpdateNotice(input);
	}

	@UseGuards(AuthGuard, RolesGuard)
	@Roles(MemberType.ADMIN)
	@Mutation(() => Notice)
	async adminRemoveNotice(@Args('noticeId') noticeStr: string): Promise<Notice> {
		const noticeId = shapeIntoMongoObjectId(noticeStr);
		return await this.noticeService.adminRemoveNotice(noticeId);
	}
}
