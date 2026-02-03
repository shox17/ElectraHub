import { Field, InputType, Int } from '@nestjs/graphql';
import {
	IsBoolean,
	IsEnum,
	IsIn,
	IsNotEmpty,
	IsOptional,
	Length,
	Min,
	ValidateIf,
	ValidateNested,
} from 'class-validator';
import { MemberAuthType, MemberStatus, MemberType } from '../../enums/member.enum';
import { availableAgentSorts, availableMemberSorts } from '../../config';
import { Direction } from '../../enums/common.enum';
import { StoreCity } from '../../enums/product.enum';
import { Type } from 'class-transformer';

/* =========================
        AUTH DTOs 
========================= */

@InputType()
export class ShopProfileInput {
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
export class MemberInput {
	@IsNotEmpty()
	@Length(3, 12)
	@Field(() => String)
	memberNick: string;

	@IsNotEmpty()
	@Length(5, 12)
	@Field(() => String)
	memberPassword: string;

	@IsNotEmpty()
	@Field(() => String)
	memberPhone: string;

	@IsOptional()
	@Field(() => MemberType, { nullable: true })
	memberType?: MemberType;

	@IsOptional()
	@Field(() => MemberAuthType, { nullable: true })
	memberAuthType?: MemberAuthType;

	// ✅ only validate this when memberType === AGENT
	@ValidateIf((o: MemberInput) => o.memberType === MemberType.AGENT)
	@IsOptional()
	@ValidateNested()
	@Type(() => ShopProfileInput)
	@Field(() => ShopProfileInput, { nullable: true })
	shopProfile?: ShopProfileInput;
}
@InputType()
export class LoginInput {
	@IsNotEmpty()
	@Length(3, 12)
	@Field(() => String)
	memberNick: string;

	@IsNotEmpty()
	@Length(5, 12)
	@Field(() => String)
	memberPassword: string;
}

/* =========================
SHOP (AGENT) LISTING SEARCH
========================= */

@InputType()
class ShopSearchInput {
	@IsOptional()
	@Field(() => String, { nullable: true })
	text?: string; // search by shopName / nick / desc

	@IsOptional()
	@Field(() => StoreCity, { nullable: true })
	shopCity?: StoreCity;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	isVerified?: boolean;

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
export class ShopsInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableAgentSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => ShopSearchInput)
	search: ShopSearchInput;
}

/* =========================
   MEMBERS (ADMIN) SEARCH
========================= */

@InputType()
class MemberSearchInput {
	@IsOptional()
	@Field(() => MemberStatus, { nullable: true })
	memberStatus?: MemberStatus;

	@IsOptional()
	@Field(() => MemberType, { nullable: true })
	memberType?: MemberType;

	@IsOptional()
	@Field(() => String, { nullable: true })
	text?: string; // nick / phone / fullname
}

@InputType()
export class MembersInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableMemberSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => MemberSearchInput)
	search: MemberSearchInput;
}
