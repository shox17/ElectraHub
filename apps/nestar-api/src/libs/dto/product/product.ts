import { Field, Int, ObjectType } from '@nestjs/graphql';
import mongoose, { ObjectId } from 'mongoose';
import GraphQLJSON from 'graphql-type-json';
import { ProductCategory, ProductStatus, StoreCity } from '../../enums/product.enum';
import { Member, TotalCounter } from '../member/member';
import { MeLiked } from '../like/like';

@ObjectType()
export class Product {
	@Field(() => String)
	_id: mongoose.ObjectId;

	@Field(() => ProductCategory)
	productCategory: ProductCategory;

	@Field(() => ProductStatus)
	productStatus: ProductStatus;

	@Field(() => StoreCity)
	storeCity: StoreCity;

	@Field(() => String)
	storeAddress: string;

	@Field(() => String)
	productTitle: string;

	@Field(() => String)
	brand: string;

	@Field(() => String)
	model: string;

	@Field(() => Number)
	productPrice: number;

	@Field(() => String)
	currency: string;

	@Field(() => Int)
	stockQty: number;

	@Field(() => Int)
	warrantyMonths: number;

	@Field(() => Boolean)
	pickupAvailable: boolean;

	@Field(() => Boolean)
	deliveryAvailable: boolean;

	@Field(() => Number)
	deliveryFee: number;

	@Field(() => [String])
	productImages: string[];

	@Field(() => String, { nullable: true })
	productDesc?: string;

	@Field(() => GraphQLJSON, { nullable: true })
	specs?: Record<string, any>;

	@Field(() => Int)
	productViews: number;

	@Field(() => Int)
	productLikes: number;

	@Field(() => Int)
	productComments: number;

	@Field(() => Int)
	productRank: number;

	@Field(() => String, { nullable: true })
	sku?: string;

	@Field(() => String)
	memberId: ObjectId;

	@Field(() => Date, { nullable: true })
	approvedAt?: Date;

	@Field(() => Date, { nullable: true })
	rejectedAt?: Date;

	@Field(() => Date, { nullable: true })
	deletedAt?: Date;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** from aggregation */

	@Field(() => Member, { nullable: true })
	memberData?: Member;

	@Field(() => [MeLiked], { nullable: true })
	meLiked?: MeLiked[];
}

@ObjectType()
export class Products {
	@Field(() => [Product])
	list: Product[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}
