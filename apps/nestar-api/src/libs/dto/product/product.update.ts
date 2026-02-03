import { Field, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
import { Types } from 'mongoose';
import GraphQLJSON from 'graphql-type-json';

import { ProductCategory, ProductStatus, StoreCity } from '../../enums/product.enum';

@InputType()
export class ProductUpdate {
	@IsNotEmpty()
	@Field(() => String)
	_id: Types.ObjectId;

	@IsOptional()
	@IsEnum(ProductCategory)
	@Field(() => ProductCategory, { nullable: true })
	productCategory?: ProductCategory;

	@IsOptional()
	@IsEnum(ProductStatus)
	@Field(() => ProductStatus, { nullable: true })
	productStatus?: ProductStatus;

	@IsOptional()
	@IsEnum(StoreCity)
	@Field(() => StoreCity, { nullable: true })
	storeCity?: StoreCity;

	@IsOptional()
	@IsString()
	@Length(3, 200)
	@Field(() => String, { nullable: true })
	storeAddress?: string;

	@IsOptional()
	@IsString()
	@Length(3, 120)
	@Field(() => String, { nullable: true })
	productTitle?: string;

	@IsOptional()
	@IsString()
	@Length(1, 60)
	@Field(() => String, { nullable: true })
	brand?: string;

	@IsOptional()
	@IsString()
	@Length(1, 80)
	@Field(() => String, { nullable: true })
	model?: string;

	@IsOptional()
	@IsNumber()
	@Min(0)
	@Field(() => Number, { nullable: true })
	productPrice?: number;

	@IsOptional()
	@IsString()
	@Length(3, 10)
	@Field(() => String, { nullable: true })
	currency?: string;

	@IsOptional()
	@IsInt()
	@Min(0)
	@Field(() => Int, { nullable: true })
	stockQty?: number;

	@IsOptional()
	@IsInt()
	@Min(0)
	@Field(() => Int, { nullable: true })
	warrantyMonths?: number;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	pickupAvailable?: boolean;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	deliveryAvailable?: boolean;

	@IsOptional()
	@IsNumber()
	@Min(0)
	@Field(() => Number, { nullable: true })
	deliveryFee?: number;

	@IsOptional()
	@Field(() => [String], { nullable: true })
	productImages?: string[];

	@IsOptional()
	@IsString()
	@Length(0, 1000)
	@Field(() => String, { nullable: true })
	productDesc?: string;

	@IsOptional()
	@Field(() => GraphQLJSON, { nullable: true })
	specs?: Record<string, any>;

	@IsOptional()
	@IsString()
	@Length(0, 80)
	@Field(() => String, { nullable: true })
	sku?: string;
}
