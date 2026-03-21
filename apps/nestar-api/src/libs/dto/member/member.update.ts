import { Field, InputType } from '@nestjs/graphql';
import { IsBoolean, IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString, Length, Matches, Min } from 'class-validator';
import mongoose, { Types } from 'mongoose';

import { MemberStatus, MemberType } from '../../enums/member.enum';
import { StoreCity } from '../../enums/product.enum';

/* =========================================================
   USER + SHOP (AGENT) — UPDATE OWN MEMBER PROFILE
========================================================= */

@InputType()
export class UpdateMyProfileInput {
	/* ===== BASIC PROFILE ===== */
	@IsNotEmpty()
	@Field(() => String)
	_id: mongoose.ObjectId;

	@IsOptional()
	@Length(3, 100)
	@Field(() => String, { nullable: true })
	memberFullName?: string;

	@IsOptional()
	@Field(() => String, { nullable: true })
	memberImage?: string;

	@IsOptional()
	@Length(3, 200)
	@Field(() => String, { nullable: true })
	memberAddress?: string;

	@IsOptional()
	@Length(0, 500)
	@Field(() => String, { nullable: true })
	memberDesc?: string;

	@IsOptional()
	@IsString()
	@Length(8, 20)
	@Field(() => String, { nullable: true })
	memberPhone?: string;

	@IsOptional()
	@Length(3, 12)
	@Matches(/^[a-zA-Z0-9_]+$/, {
		message: 'Nick must contain only letters, numbers and underscores',
	})
	@Field(() => String, { nullable: true })
	memberNick?: string;

	@IsOptional()
	@IsString()
	@Length(5, 64)
	@Field(() => String, { nullable: true })
	memberPassword?: string;

	@IsOptional()
	@IsEnum(MemberStatus)
	@Field(() => MemberStatus, { nullable: true })
	memberStatus?: MemberStatus;
}

/* =========================================================
   SHOP (AGENT) — UPDATE SHOP PROFILE
========================================================= */

@InputType()
export class ShopProfileUpdateInput {
	@IsNotEmpty()
	@Field(() => String)
	_id: mongoose.ObjectId; 
	
	@IsOptional()
	@Length(2, 50)
	@Field(() => String, { nullable: true })
	shopName?: string;

	@IsOptional()
	@IsEnum(StoreCity)
	@Field(() => StoreCity, { nullable: true })
	shopCity?: StoreCity;

	@IsOptional()
	@Length(5, 120)
	@Field(() => String, { nullable: true })
	shopAddress?: string;

	@IsOptional()
	@Length(5, 50)
	@Field(() => String, { nullable: true })
	shopBusinessNumber?: string;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	pickupAvailable?: boolean;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	deliveryAvailable?: boolean;
}

@InputType()
export class UpdateMyShopProfileInput {
	@IsOptional()
	@Field(() => ShopProfileUpdateInput, { nullable: true })
	shopProfile: ShopProfileUpdateInput;
}

/* =========================================================
   ADMIN — MEMBER MODERATION
========================================================= */

@InputType()
export class AdminUpdateMemberInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	_id: Types.ObjectId;

	@IsOptional()
	@IsEnum(MemberType)
	@Field(() => MemberType, { nullable: true })
	memberType?: MemberType;

	@IsOptional()
	@IsEnum(MemberStatus)
	@Field(() => MemberStatus, { nullable: true })
	memberStatus?: MemberStatus;

	// Shop verification (admin only)
	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	isShopVerified?: boolean;

	// Reward / penalty points
	@IsOptional()
	@Min(0)
	@Field(() => Number, { nullable: true })
	memberPoints?: number;
}
