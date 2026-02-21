import { Args, Context, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards, BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { GraphQLUpload, FileUpload } from 'graphql-upload';
import { createWriteStream } from 'fs';
import { mkdir } from 'fs/promises';
import * as path from 'path';
import { pipeline } from 'stream/promises';

import { MemberService } from './member.service';

import { Member, Members } from '../../libs/dto/member/member';
import { LoginInput, MemberInput, MembersInquiry, ShopsInquiry } from '../../libs/dto/member/member.input';

import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { WithoutGuard } from '../auth/guards/without.guard';

import { AuthMember } from '../auth/decorators/authMember.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { MemberType } from '../../libs/enums/member.enum';

import { Message } from '../../libs/enums/common.enum';
import { getSerialForImage, validMimeTypes, shapeIntoMongoObjectId } from '../../libs/config';
import {
	AdminUpdateMemberInput,
	UpdateMyProfileInput,
	UpdateMyShopProfileInput,
} from '../../libs/dto/member/member.update';

const UPLOAD_TARGETS = new Set(['members', 'products', 'articles', 'shops']);

@Resolver(() => Member)
export class MemberResolver {
	constructor(private readonly memberService: MemberService) {}

	/* =========================
      AUTH
    ========================= */

	@Mutation(() => Member)
	async signup(@Args('input') input: MemberInput, @Context() ctx: any): Promise<Member> {
		return this.memberService.signup(input, ctx.res);
	}

	@Mutation(() => Member)
	async login(@Args('input') input: LoginInput, @Context() ctx: any): Promise<Member> {
		return this.memberService.login(input, ctx.res);
	}

	// returns new access token
	@Mutation(() => String)
	refreshToken(@Context() ctx: any) {
		return this.memberService.refreshAccessToken(ctx.req);
	}

	// clears refresh cookie
	@Mutation(() => Boolean)
	logout(@Context() ctx: any) {
		return this.memberService.logout(ctx.res);
	}

	@UseGuards(AuthGuard)
	@Query(() => String)
	async checkAuth(@AuthMember('memberNick') memberNick: string): Promise<string> {
		return `Hi ${memberNick}`;
	}

	@Roles(MemberType.USER, MemberType.AGENT)
	@UseGuards(AuthGuard, RolesGuard)
	@Query(() => String)
	async checkAuthRoles(@AuthMember() authMember: Member): Promise<string> {
		return `Hi ${authMember.memberNick}, you are ${authMember.memberType} (memberId: ${authMember._id})`;
	}

	/* =========================
      PUBLIC (OPTIONAL AUTH)
    ========================= */

	@UseGuards(WithoutGuard)
	@Query(() => Member)
	async getMember(
		@Args('memberId') memberIdStr: string,
		@AuthMember('_id') authMemberId: Types.ObjectId | null,
	): Promise<Member> {
		const targetId = shapeIntoMongoObjectId(memberIdStr);
		return this.memberService.getMember(authMemberId, targetId);
	}

	@UseGuards(WithoutGuard)
	@Query(() => Members)
	async getAgents(
		@Args('input') input: ShopsInquiry,
		@AuthMember('_id') authMemberId: Types.ObjectId | null,
	): Promise<Members> {
		return this.memberService.getAgents(authMemberId, input);
	}

	/* =========================
      UPDATE OWN PROFILE
    ========================= */

	@UseGuards(AuthGuard)
	@Mutation(() => Member)
	async updateMyProfile(
		@Args('input') input: UpdateMyProfileInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Member> {
		return this.memberService.updateMyProfile(memberId, input);
	}

	/* =========================
      UPDATE SHOP PROFILE (AGENT)
    ========================= */

	@Roles(MemberType.AGENT)
	@UseGuards(AuthGuard, RolesGuard)
	@Mutation(() => Member)
	async updateMyShopProfile(
		@Args('input') input: UpdateMyShopProfileInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Member> {
		return this.memberService.updateMyShopProfile(memberId, input);
	}

	/* =========================
      SOCIAL
    ========================= */

	@UseGuards(AuthGuard)
	@Mutation(() => Member)
	async likeTargetMember(
		@Args('memberId') memberIdStr: string,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Member> {
		const likeRefId = shapeIntoMongoObjectId(memberIdStr);
		return this.memberService.likeTargetMember(memberId, likeRefId);
	}

	/* =========================
      ADMIN
    ========================= */

	@Roles(MemberType.ADMIN)
	@UseGuards(AuthGuard, RolesGuard)
	@Query(() => Members)
	async getAllMembersByAdmin(@Args('input') input: MembersInquiry): Promise<Members> {
		return this.memberService.getAllMembersByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(AuthGuard, RolesGuard)
	@Mutation(() => Member)
	async adminUpdateMember(@Args('input') input: AdminUpdateMemberInput): Promise<Member> {
		return this.memberService.adminUpdateMember(input);
	}

	/* =========================
      UPLOADS
    ========================= */

	@UseGuards(AuthGuard)
	@Mutation(() => String)
	async imageUploader(
		@Args({ name: 'file', type: () => GraphQLUpload }) file: FileUpload,
		@Args('target') target: string,
	): Promise<string> {
		const { createReadStream, filename, mimetype } = file;

		if (!filename) throw new BadRequestException(Message.UPLOAD_FAILED);
		if (!validMimeTypes.includes(mimetype)) throw new BadRequestException(Message.PROVIDE_ALLOWED_FORMAT);
		if (!UPLOAD_TARGETS.has(target)) throw new BadRequestException(Message.BAD_REQUEST);

		const imageName = getSerialForImage(filename);

		const baseDir = path.resolve(process.cwd(), 'uploads', target);
		await mkdir(baseDir, { recursive: true });

		const diskPath = path.join(baseDir, imageName);
		const publicUrl = path.posix.join('uploads', target, imageName);

		await pipeline(createReadStream(), createWriteStream(diskPath));
		return publicUrl;
	}

	@UseGuards(AuthGuard)
	@Mutation(() => [String])
	async imagesUploader(
		@Args('files', { type: () => [GraphQLUpload] }) files: Promise<FileUpload>[],
		@Args('target') target: string,
	): Promise<string[]> {
		if (!UPLOAD_TARGETS.has(target)) throw new BadRequestException(Message.BAD_REQUEST);

		const baseDir = path.resolve(process.cwd(), 'uploads', target);
		await mkdir(baseDir, { recursive: true });

		const results: string[] = [];

		await Promise.all(
			files.map(async (filePromise, index) => {
				try {
					const { filename, mimetype, createReadStream } = await filePromise;

					if (!filename) return;
					if (!validMimeTypes.includes(mimetype)) throw new BadRequestException(Message.PROVIDE_ALLOWED_FORMAT);

					const imageName = getSerialForImage(filename);
					const diskPath = path.join(baseDir, imageName);
					const publicUrl = path.posix.join('uploads', target, imageName);

					await pipeline(createReadStream(), createWriteStream(diskPath));
					results[index] = publicUrl;
				} catch {
					// skip failed files
				}
			}),
		);

		return results.filter(Boolean);
	}
}
