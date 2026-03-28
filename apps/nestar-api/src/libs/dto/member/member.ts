import { Field, Int, ObjectType } from '@nestjs/graphql';
import mongoose from 'mongoose';

import { MemberAuthType, MemberStatus, MemberType } from '../../enums/member.enum';
import { StoreCity } from '../../enums/product.enum';

import { MeFollowed } from './../follow/follow';
import { MeLiked } from '../like/like';

@ObjectType()
export class ShopProfile {
	@Field(() => String, { nullable: true })
	shopName?: string;

	@Field(() => StoreCity, { nullable: true })
	shopCity?: StoreCity;

	@Field(() => String, { nullable: true })
	shopAddress?: string;

	@Field(() => String, { nullable: true })
	shopBusinessNumber?: string;

	@Field(() => Boolean)
	pickupAvailable: boolean;

	@Field(() => Boolean)
	deliveryAvailable: boolean;

	@Field(() => Boolean, { nullable: true })
    isVerified?: boolean;

	@Field(() => Date, { nullable: true })
	verifiedAt?: Date;

	@Field(() => Number, { nullable: true })
	ratingAvg?: number;

	@Field(() => Int, { nullable: true })
	totalReviews?: number;
}

@ObjectType()
export class Member {
	@Field(() => String)
	_id: mongoose.ObjectId;

	@Field(() => MemberType)
	memberType: MemberType;

	@Field(() => MemberStatus)
	memberStatus: MemberStatus;

	@Field(() => MemberAuthType)
	memberAuthType: MemberAuthType;

	@Field(() => String)
	memberPhone: string;

	@Field(() => String)
	memberNick: string;

	// never expose in GraphQL schema
	memberPassword?: string;

	@Field(() => String, { nullable: true })
	memberFullName?: string;

	@Field(() => String)
	memberImage: string;

	@Field(() => String, { nullable: true })
	memberAddress?: string;

	@Field(() => String, { nullable: true })
	memberDesc?: string;

	/**
	 * ✅ Shop profile (only for AGENT accounts)
	 * - USER/ADMIN => null/undefined
	 * - AGENT => object
	 */
	@Field(() => ShopProfile, { nullable: true })
	shopProfile?: ShopProfile;

	@Field(() => Int)
	memberProducts: number;

	@Field(() => Int)
	memberArticles: number;

	@Field(() => Int)
	memberFollowers: number;

	@Field(() => Int)
	memberFollowings: number;

	@Field(() => Int)
	memberPoints: number;

	@Field(() => Int)
	memberLikes: number;

	@Field(() => Int)
	memberViews: number;

	@Field(() => Int)
	memberComments: number;

	@Field(() => Int)
	memberRank: number;

	@Field(() => Int)
	memberWarnings: number;

	@Field(() => Int)
	memberBlocks: number;

	@Field(() => Date, { nullable: true })
	deletedAt?: Date;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	@Field(() => String, { nullable: true })
	accessToken?: string;

	/** from aggregation */
	@Field(() => [MeLiked], { nullable: true })
	meLiked?: MeLiked[];

	@Field(() => [MeFollowed], { nullable: true })
	meFollowed?: MeFollowed[];
}

@ObjectType()
export class TotalCounter {
	@Field(() => Int, { nullable: true })
	total: number;
}

@ObjectType()
export class Members {
	@Field(() => [Member])
	list: Member[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}
