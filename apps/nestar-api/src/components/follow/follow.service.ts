import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { shapeIntoMongoObjectId } from './../../libs/config';
import { InjectModel } from '@nestjs/mongoose';
import { MemberService } from '../member/member.service';
import { Model, Types } from 'mongoose';
import { Follower, Followers, Following, Followings } from '../../libs/dto/follow/follow';
import {
	lookupAuthMemberFollowed,
	lookupAuthMemberLiked,
	lookupFollowerData,
	lookupFollowingData,
} from '../../libs/config';
import { Direction, Message } from '../../libs/enums/common.enum';
import { FollowInquiry } from '../../libs/dto/follow/follow.input';
import { T } from '../../libs/types/common';
import { LikeGroup } from '../../libs/enums/like.enum';
import { NotificationService } from '../notification/notification.service';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';

@Injectable()
export class FollowService {
	constructor(
		@InjectModel('Follow') private readonly followModel: Model<Follower | Following>,
		private readonly memberService: MemberService,
		private readonly notificationService: NotificationService,
	) {}

	/* =========================
      SUBSCRIBE / UNSUBSCRIBE
    ========================= */

	async subscribe(followerId: Types.ObjectId, followingId: Types.ObjectId): Promise<Follower> {
		// self follow protection
		if (followerId.toString() === followingId.toString()) {
			throw new BadRequestException(Message.SELF_SUBSCRIPTION_DENIED);
		}

		// make sure target member exists
		const targetMember = await this.memberService.getMember(null, shapeIntoMongoObjectId(followingId));
		if (!targetMember) throw new NotFoundException(Message.NO_DATA_FOUND);

		// prevent duplicates
		const exists = await this.followModel.findOne({ followerId, followingId }).lean().exec();
		if (exists) throw new BadRequestException(Message.ALREADY_SUBSCRIBED ?? Message.BAD_REQUEST);

		const created = await this.registerSubscription(followerId, followingId);

		await this.memberService.memberStatsEditor({ _id: followerId, targetKey: 'memberFollowings', modifier: 1 });
		await this.memberService.memberStatsEditor({ _id: followingId, targetKey: 'memberFollowers', modifier: 1 });

		// create FOLLOW notification (event-driven)
		const followerMember = await this.memberService.getMember(null, followerId);
		await this.notificationService.createEventNotification({
			notificationType: NotificationType.FOLLOW,
			notificationGroup: NotificationGroup.MEMBER,

			authorId: followerId, // who followed
			receiverId: followingId, // who gets notification

			notificationTitle: 'New follower',
			notificationDesc: `${followerMember.memberNick ?? 'Someone'} started following you`,
		});

		return created as Follower;
	}

	private async registerSubscription(followerId: Types.ObjectId, followingId: Types.ObjectId): Promise<Follower> {
		try {
			return await this.followModel.create({
				followingId: followingId,
				followerId: followerId,
			});
		} catch (err) {
			console.log('Error, Service.model:', err.message);
			throw new BadRequestException(Message.CREATE_FAILED);
		}
	}

	async unsubscribe(followerId: Types.ObjectId, followingId: Types.ObjectId): Promise<Follower> {
		// make sure target member exists
		const targetMember = await this.memberService.getMember(null, followingId);
		if (!targetMember) throw new NotFoundException(Message.NO_DATA_FOUND);

		const removed = await this.followModel
			.findOneAndDelete({
				followingId: followingId,
				followerId: followerId,
			})
			.exec();
		if (!removed) throw new NotFoundException(Message.NO_DATA_FOUND);

		await this.memberService.memberStatsEditor({ _id: followerId, targetKey: 'memberFollowings', modifier: -1 });
		await this.memberService.memberStatsEditor({ _id: followingId, targetKey: 'memberFollowers', modifier: -1 });

		return removed as Follower;
	}

	/* =========================
      LISTS (OPTIONAL AUTH VIEWER)
      - viewerId can be null (public)
      - search.followerId / search.followingId decides the target
    ========================= */

	async getMemberFollowings(viewerId: Types.ObjectId | null, input: FollowInquiry): Promise<Followings> {
		const { page, limit, search } = input;

		if (!search?.followerId) throw new BadRequestException(Message.BAD_REQUEST);

		const match: T = { followerId: search.followerId };

		const sort: T = { createdAt: Direction.DESC };

		const listPipeline: any[] = [{ $skip: (page - 1) * limit }, { $limit: limit }];

		// ✅ only attach "meLiked / meFollowed" when viewer exists
		if (viewerId) {
			listPipeline.push(
				lookupAuthMemberLiked(viewerId, LikeGroup.MEMBER, '$followingId'),
				lookupAuthMemberFollowed({ followerId: viewerId, followingId: '$followingId' }),
			);
		}

		listPipeline.push(lookupFollowingData, { $unwind: '$followingData' });

		const result = await this.followModel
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
		return result[0] as Followings;
	}

	async getMemberFollowers(viewerId: Types.ObjectId | null, input: FollowInquiry): Promise<Followers> {
		const { page, limit, search } = input;

		if (!search?.followingId) throw new BadRequestException(Message.BAD_REQUEST);

		const match: T = { followingId: search.followingId };

		const sort: T = { createdAt: Direction.DESC };

		const listPipeline: any[] = [{ $skip: (page - 1) * limit }, { $limit: limit }];

		// ✅ only attach "meLiked / meFollowed" when viewer exists
		if (viewerId) {
			listPipeline.push(
				lookupAuthMemberLiked(viewerId, LikeGroup.MEMBER, '$followerId'),
				lookupAuthMemberFollowed({ followerId: viewerId, followingId: '$followerId' }),
			);
		}

		listPipeline.push(lookupFollowerData, { $unwind: '$followerData' });

		const result = await this.followModel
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
		return result[0] as Followers;
	}
}
