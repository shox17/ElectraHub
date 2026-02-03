import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { LikeGroup } from '../../enums/like.enum';
import { Types } from 'mongoose';

@InputType()
export class LikeInput {
	@IsNotEmpty()
	@Field(() => String)
	memberId: Types.ObjectId;

	@IsNotEmpty()
	@Field(() => String)
	likeRefId: Types.ObjectId;

	@IsNotEmpty()
	@IsEnum(LikeGroup)
	@Field(() => LikeGroup)
	likeGroup: LikeGroup;
}
