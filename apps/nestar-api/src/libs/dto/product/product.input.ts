import { Field, InputType, Int } from '@nestjs/graphql';
import {
	IsBoolean,
	IsEnum,
	IsIn,
	IsInt,
	IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString,
	Length,
	Min,
} from 'class-validator';
import { Types } from 'mongoose';

import { ProductCategory, ProductStatus, StoreCity } from '../../enums/product.enum';
import { availableProductSorts } from '../../config';
import { Direction } from '../../enums/common.enum';
import GraphQLJSON from 'graphql-type-json';

/* =========================================================
   CREATE / UPDATE PRODUCT (SHOP)
========================================================= */

@InputType()
export class ProductInput {
	@IsNotEmpty()
	@IsEnum(ProductCategory)
	@Field(() => ProductCategory)
	productCategory: ProductCategory;

	// Usually set by service: DRAFT/PENDING
	@IsOptional()
	@IsEnum(ProductStatus)
	@Field(() => ProductStatus, { nullable: true })
	productStatus?: ProductStatus;

	@IsNotEmpty()
	@IsEnum(StoreCity)
	@Field(() => StoreCity)
	storeCity: StoreCity;

	@IsNotEmpty()
	@IsString()
	@Length(3, 200)
	@Field(() => String)
	storeAddress: string;

	@IsNotEmpty()
	@IsString()
	@Length(3, 120)
	@Field(() => String)
	productTitle: string;

	@IsNotEmpty()
	@IsString()
	@Length(1, 60)
	@Field(() => String)
	brand: string;

	@IsNotEmpty()
	@IsString()
	@Length(1, 80)
	@Field(() => String)
	model: string;

	@IsNotEmpty()
	@IsNumber()
	@Min(0)
	@Field(() => Number)
	productPrice: number;

	@IsOptional()
	@IsString()
	@Length(3, 10)
	@Field(() => String, { nullable: true })
	currency?: string; // default handled by schema: KRW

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

	@IsNotEmpty()
	@Field(() => [String])
	productImages: string[];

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

	// set in service from auth
	memberId?: Types.ObjectId;
}

/* =========================================================
   RANGE FILTER INPUTS
========================================================= */

@InputType()
export class PriceRange {
	@IsOptional()
	@IsNumber()
	@Min(0)
	@Field(() => Number, { nullable: true })
	min?: number;

	@IsOptional()
	@IsNumber()
	@Min(0)
	@Field(() => Number, { nullable: true })
	max?: number;
}

@InputType()
export class WarrantyRange {
	@IsOptional()
	@IsInt()
	@Min(0)
	@Field(() => Int, { nullable: true })
	min?: number;

	@IsOptional()
	@IsInt()
	@Min(0)
	@Field(() => Int, { nullable: true })
	max?: number;
}

@InputType()
export class PeriodRange {
	@IsOptional()
	@Field(() => Date, { nullable: true })
	start?: Date;

	@IsOptional()
	@Field(() => Date, { nullable: true })
	end?: Date;
}

/* =========================================================
   PUBLIC PRODUCTS SEARCH (MARKETPLACE)
========================================================= */

@InputType()
class ProductSearchInput {
	@IsOptional()
	@Field(() => String, { nullable: true })
	memberId?: Types.ObjectId; // filter by seller/shop

	@IsOptional()
	@Field(() => [StoreCity], { nullable: true })
	storeCityList?: StoreCity[];

	@IsOptional()
	@Field(() => [ProductCategory], { nullable: true })
	categoryList?: ProductCategory[];

	@IsOptional()
	@IsString()
	@Field(() => String, { nullable: true })
	brand?: string;

	@IsOptional()
	@IsString()
	@Field(() => String, { nullable: true })
	model?: string;

	@IsOptional()
	@Field(() => PriceRange, { nullable: true })
	priceRange?: PriceRange;

	@IsOptional()
	@Field(() => WarrantyRange, { nullable: true })
	warrantyRange?: WarrantyRange;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	pickupAvailable?: boolean;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	deliveryAvailable?: boolean;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true, description: 'true => stockQty > 0' })
	inStockOnly?: boolean;

	@IsOptional()
	@Field(() => PeriodRange, { nullable: true })
	createdAtRange?: PeriodRange;

	@IsOptional()
	@IsString()
	@Field(() => String, { nullable: true })
	text?: string; // search by title/desc/brand/model/sku
}

@InputType()
export class ProductsInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableProductSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => ProductSearchInput)
	search: ProductSearchInput;
}

/* =========================================================
   SHOP PRODUCTS INQUIRY (AGENT)
   - shop views their own items by status (DRAFT/PENDING/ACTIVE/etc.)
========================================================= */

@InputType()
class ShopProductSearch {
	@IsOptional()
	@IsEnum(ProductStatus)
	@Field(() => ProductStatus, { nullable: true })
	productStatus?: ProductStatus;
}

@InputType()
export class ShopProductsInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableProductSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => ShopProductSearch)
	search: ShopProductSearch;
}

/* =========================================================
   ADMIN ALL PRODUCTS INQUIRY
========================================================= */

@InputType()
export class AdminProductSearchInput {
	@IsOptional()
	@IsEnum(ProductStatus)
	@Field(() => ProductStatus, { nullable: true })
	productStatus?: ProductStatus;

	@IsOptional()
	@Field(() => [StoreCity], { nullable: true })
	storeCityList?: StoreCity[];

	@IsOptional()
	@Field(() => [ProductCategory], { nullable: true })
	categoryList?: ProductCategory[];
}

@InputType()
export class AllProductsInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableProductSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@Field(() => AdminProductSearchInput)
	search: AdminProductSearchInput;
}

/* =========================================================
   SIMPLE PAGINATION INPUT (KEEP)
========================================================= */

@InputType()
export class OrdinaryInquiry {
	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@Min(1)
	@Field(() => Int)
	limit: number;
}
