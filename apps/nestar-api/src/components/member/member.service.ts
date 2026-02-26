import {
	BadRequestException,
	ForbiddenException,
	Injectable,
	InternalServerErrorException,
	NotFoundException,
	UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Response, Request } from 'express';

import { Member, Members } from '../../libs/dto/member/member';
import { LoginInput, MemberInput, MembersInquiry, ShopsInquiry } from '../../libs/dto/member/member.input';

import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { Direction, Message } from '../../libs/enums/common.enum';

import { AuthService } from '../auth/auth.service';

import { StatisticModifier, T } from '../../libs/types/common';

import { ViewService } from '../view/view.service';
import { ViewInput } from '../../libs/dto/view/view.input';
import { ViewGroup } from '../../libs/enums/view.enum';

import { LikeService } from '../like/like.service';
import { LikeInput } from '../../libs/dto/like/like.input';
import { LikeGroup } from '../../libs/enums/like.enum';

import { Follower, Following, MeFollowed } from '../../libs/dto/follow/follow';
import { lookupAuthMemberLiked } from '../../libs/config';

import {
	UpdateMyProfileInput,
	UpdateMyShopProfileInput,
	AdminUpdateMemberInput,
} from '../../libs/dto/member/member.update';

@Injectable()
export class MemberService {
	constructor(
		@InjectModel('Member') private readonly memberModel: Model<Member>,
		@InjectModel('Follow') private readonly followModel: Model<Follower | Following>,
		private readonly authService: AuthService,
		private readonly viewService: ViewService,
		private readonly likeService: LikeService,
	) {}

	/* =========================
      AUTH
    ========================= */

	async signup(input: MemberInput, res: Response): Promise<Member> {
		const memberType = input.memberType ?? MemberType.USER;

		// user/admin cannot send shopProfile
		if (memberType !== MemberType.AGENT && input.shopProfile) {
			throw new BadRequestException('Only AGENT can set shopProfile.');
		}

		// agent can send it (optional)
		// If agent did not send it, you can set default: undefined
		if (memberType === MemberType.AGENT) {
			input.shopProfile = input.shopProfile ?? undefined;
		} else {
			delete (input as any).shopProfile;
		}

		input.memberPassword = await this.authService.hashPassword(input.memberPassword);

		const created = await this.memberModel.create(input);

		const accessToken = await this.authService.createAccessToken(created);
		const refreshToken = await this.authService.createRefreshToken(created);

		res.cookie('refreshToken', refreshToken, {
			httpOnly: true,
			secure: process.env.NODE_ENV === 'production',
			sameSite: 'lax',
			path: '/graphql',
		});

		created.accessToken = accessToken;
		return created as Member;
	}

	async login(input: LoginInput, res: Response): Promise<Member> {
		const { memberNick, memberPassword } = input;

		const member = await this.memberModel.findOne({ memberNick }).select('+memberPassword').exec();

		if (!member || member.memberStatus === MemberStatus.DELETE) {
			throw new NotFoundException(Message.NO_MEMBER_NICK);
		}
		if (member.memberStatus === MemberStatus.BLOCK) {
			throw new ForbiddenException(Message.BLOCKED_USER);
		}

		const ok = await this.authService.comparePassword(memberPassword, member.memberPassword);
		if (!ok) throw new UnauthorizedException(Message.WRONG_PASSWORD);

		const accessToken = await this.authService.createAccessToken(member);
		const refreshToken = await this.authService.createRefreshToken(member);

		res.cookie('refreshToken', refreshToken, {
			httpOnly: true,
			secure: process.env.NODE_ENV === 'production',
			sameSite: 'lax',
			path: '/graphql',
		});

		member.accessToken = accessToken;
		return member as Member;
	}

	async refreshAccessToken(req: Request): Promise<string> {
		const rt = (req as any).cookies?.refreshToken;
		if (!rt) throw new UnauthorizedException('No refresh token');

		const payload = await this.authService.verifyRefreshToken(rt);

		const member = await this.memberModel.findById(payload._id).exec();
		if (!member || member.memberStatus !== MemberStatus.ACTIVE) {
			throw new UnauthorizedException('Member not active');
		}

		return this.authService.createAccessToken(member);
	}

	async logout(res: Response): Promise<boolean> {
		res.clearCookie('refreshToken', { path: '/graphql' });
		return true;
	}

	/* =========================
      UPDATE OWN PROFILE (USER + AGENT)
    ========================= */

	async updateMyProfile(memberId: Types.ObjectId, input: UpdateMyProfileInput): Promise<Member> {
		try {
			const requestedStatus = input.memberStatus;
			if (requestedStatus && requestedStatus !== MemberStatus.DELETE) {
				throw new BadRequestException(Message.BAD_REQUEST);
			}

			if (requestedStatus === MemberStatus.DELETE) {
				const deleted = await this.memberModel
					.findOneAndUpdate(
						{ _id: memberId, memberStatus: MemberStatus.ACTIVE },
						{ $set: { memberStatus: MemberStatus.DELETE, deletedAt: new Date() } },
						{ new: true },
					)
					.exec();

				if (!deleted) throw new InternalServerErrorException(Message.UPDATE_FAILED);

				deleted.accessToken = '';
				return deleted as Member;
			}

			// normal profile update
			if (input.memberPassword) {
				input.memberPassword = await this.authService.hashPassword(input.memberPassword);
			}

			const updated = await this.memberModel
				.findOneAndUpdate({ _id: memberId, memberStatus: MemberStatus.ACTIVE }, { $set: input }, { new: true })
				.exec();

			if (!updated) throw new InternalServerErrorException(Message.UPDATE_FAILED);

			updated.accessToken = await this.authService.createToken(updated);
			return updated as Member;
		} catch (err: any) {
			if (err?.code === 11000) throw new BadRequestException(Message.USED_MEMBER_NICK_OR_PHONE);
			throw err;
		}
	}

	/* =========================
      UPDATE SHOP PROFILE (AGENT)
    ========================= */

	async updateMyShopProfile(memberId: Types.ObjectId, input: UpdateMyShopProfileInput): Promise<Member> {
		const updateData = {};
		if (input.shopProfile) {
			Object.keys(input.shopProfile).forEach((key) => {
				updateData[`shopProfile.${key}`] = input.shopProfile[key];
			});
		}

		const updated = await this.memberModel
			.findOneAndUpdate(
				{ _id: memberId, memberStatus: MemberStatus.ACTIVE, memberType: MemberType.AGENT },
				{ $set: updateData },
				{ new: true },
			)
			.exec();

		if (!updated) throw new InternalServerErrorException(Message.UPDATE_FAILED);

		updated.accessToken = await this.authService.createToken(updated);
		return updated as Member;
	}

	/* =========================
      GET MEMBER (OPTIONAL AUTH)
    ========================= */

	async getMember(authMemberId: Types.ObjectId | null, targetId: Types.ObjectId): Promise<Member> {
		const search: T = {
			_id: targetId,
			memberStatus: { $in: [MemberStatus.ACTIVE, MemberStatus.BLOCK] },
		};

		const target: Member = await this.memberModel.findOne(search).lean().exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const member = Object.assign(new Member(), target);

		if (!authMemberId) return member;

		const viewInput: ViewInput = {
			memberId: authMemberId,
			viewRefId: targetId,
			viewGroup: ViewGroup.MEMBER,
		};

		const isNewView = await this.viewService.recordView(viewInput);
		if (isNewView) {
			await this.memberModel.updateOne(search, { $inc: { memberViews: 1 } }).exec();
			member.memberViews = (member.memberViews ?? 0) + 1;
		}

		const likeInput: LikeInput = {
			memberId: authMemberId,
			likeRefId: targetId,
			likeGroup: LikeGroup.MEMBER,
		};
		member.meLiked = await this.likeService.checkLikeExistence(likeInput);

		member.meFollowed = await this.checkSubscription(authMemberId, targetId);

		return member;
	}

	private async checkSubscription(followerId: Types.ObjectId, followingId: Types.ObjectId): Promise<MeFollowed[]> {
		const found = await this.followModel.findOne({ followerId, followingId }).lean().exec();
		return found ? [{ followerId, followingId, myFollowing: true }] : [];
	}

	/* =========================
      GET SHOPS (AGENTS) LIST (OPTIONAL AUTH)
    ========================= */

	async getAgents(authMemberId: Types.ObjectId | null, input: ShopsInquiry): Promise<Members> {
		const { text } = input.search;

		const match: T = {
			memberType: MemberType.AGENT,
			memberStatus: MemberStatus.ACTIVE,
		};

		if (text) match.memberNick = { $regex: new RegExp(text, 'i') };

		const sort: T = { [input?.sort ?? 'createdAt']: input?.direction ?? Direction.DESC };

		const listPipeline: any[] = [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }];

		if (authMemberId) listPipeline.push(lookupAuthMemberLiked(authMemberId, LikeGroup.MEMBER));

		const result = await this.memberModel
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

		return result[0] as Members;
	}

	/* =========================
      LIKE MEMBER (TOGGLE)
    ========================= */

	async likeTargetMember(memberId: Types.ObjectId, likeRefId: Types.ObjectId): Promise<Member> {
		const target: Member = await this.memberModel.findOne({ _id: likeRefId, memberStatus: MemberStatus.ACTIVE }).exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const input: LikeInput = {
			memberId,
			likeRefId,
			likeGroup: LikeGroup.MEMBER,
		};

		const modifier = await this.likeService.toggleLike(input);

		const updated = await this.memberStatsEditor({
			_id: likeRefId,
			targetKey: 'memberLikes',
			modifier,
		});

		if (!updated) throw new InternalServerErrorException(Message.SOMETHING_WENT_WRONG);
		return updated;
	}

	/* =========================
      ADMIN
    ========================= */

	async getAllMembersByAdmin(input: MembersInquiry): Promise<Members> {
		const { memberStatus, memberType, text } = input.search;

		const match: T = {};
		if (memberStatus) match.memberStatus = memberStatus;
		if (memberType) match.memberType = memberType;
		if (text) match.memberNick = { $regex: new RegExp(text, 'i') };

		const sort: T = { [input?.sort ?? 'createdAt']: input?.direction ?? Direction.DESC };

		const result = await this.memberModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result[0] as Members;
	}

	async adminUpdateMember(input: AdminUpdateMemberInput): Promise<Member> {
		const { _id, isShopVerified, memberPoints, ...rest } = input;

		const updateDoc: any = { ...rest };

		if (typeof memberPoints === 'number') updateDoc.memberPoints = memberPoints;

		if (typeof isShopVerified === 'boolean') {
			updateDoc['shopProfile.isVerified'] = isShopVerified;
			updateDoc['shopProfile.verifiedAt'] = isShopVerified ? new Date() : null;
		}

		// Admin soft delete (same logic: status DELETE => set deletedAt)
		if (rest.memberStatus === MemberStatus.DELETE) {
			updateDoc.deletedAt = new Date();
		}

		const updated = await this.memberModel.findOneAndUpdate({ _id }, { $set: updateDoc }, { new: true }).exec();
		if (!updated) throw new NotFoundException(Message.NO_DATA_FOUND);

		return updated as Member;
	}

	/* =========================
      STATS
    ========================= */

	async memberStatsEditor(input: StatisticModifier): Promise<Member> {
		const { _id, targetKey, modifier } = input;

		const updated = await this.memberModel
			.findOneAndUpdate(
				{ _id },
				[
					{
						$set: {
							[targetKey]: {
								$max: [0, { $add: [{ $ifNull: [`$${targetKey}`, 0] }, modifier] }],
							},
						},
					},
				],
				{ new: true },
			)
			.exec();

		return updated as Member;
	}
}
