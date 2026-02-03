import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { ViewGroup } from '../../enums/view.enum';
import { Types } from 'mongoose';

@InputType()
export class ViewInput {
	@IsNotEmpty()
	@Field(() => String)
	memberId: Types.ObjectId;

	@IsNotEmpty()
	@Field(() => String)
	viewRefId: Types.ObjectId;

	@IsNotEmpty()
	@IsEnum(ViewGroup)
	@Field(() => ViewGroup)
	viewGroup: ViewGroup;
}
