import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { FollowService } from './follow.service';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { Follower, Followers, Followings } from '../../libs/dto/follow/follow';
import { AuthMember } from '../auth/decorators/authMember.decorator';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { Types } from 'mongoose';
import { WithoutGuard } from '../auth/guards/without.guard';
import { FollowInput, FollowInquiry } from '../../libs/dto/follow/follow.input';

@Resolver()
export class FollowResolver {
	constructor(private readonly followService: FollowService) {}

	/* =========================
      SUBSCRIBE / UNSUBSCRIBE
    ========================= */

	@UseGuards(AuthGuard)
	@Mutation(() => Follower)
	async subscribe(@Args('input') input: FollowInput, @AuthMember('_id') memberId: Types.ObjectId): Promise<Follower> {
		const followingId = shapeIntoMongoObjectId(input.followingId);
		return await this.followService.subscribe(memberId, followingId);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Follower)
	async unsubscribe(@Args('input') input: FollowInput, @AuthMember('_id') memberId: Types.ObjectId): Promise<Follower> {
		const followingId = shapeIntoMongoObjectId(input.followingId);
		return await this.followService.unsubscribe(memberId, followingId);
	}

	/* =========================
      LISTS (OPTIONAL AUTH)
      - getMemberFollowings: "who does X follow?"
      - getMemberFollowers: "who follows X?"
    ========================= */

	@UseGuards(WithoutGuard)
	@Query(() => Followings)
	async getMemberFollowings(
		@Args('input') input: FollowInquiry,
		@AuthMember('_id') authMemberId: Types.ObjectId | null,
	): Promise<Followings> {
		const { followerId } = input.search;
		input.search.followerId = shapeIntoMongoObjectId(followerId);
		return await this.followService.getMemberFollowings(authMemberId, input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => Followers)
	async getMemberFollowers(
		@Args('input') input: FollowInquiry,
		@AuthMember('_id') authMemberId: Types.ObjectId | null,
	): Promise<Followers> {
		const { followingId } = input.search;
		input.search.followingId = shapeIntoMongoObjectId(followingId);
		return await this.followService.getMemberFollowers(authMemberId, input);
	}
}
