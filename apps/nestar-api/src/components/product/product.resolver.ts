import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Types } from 'mongoose';

import { ProductService } from './product.service';

import { Product, Products } from '../../libs/dto/product/product';
import {
	ProductInput,
	ProductsInquiry,
	ShopProductsInquiry,
	AllProductsInquiry,
	OrdinaryInquiry,
} from '../../libs/dto/product/product.input';
import { ProductUpdate } from '../../libs/dto/product/product.update';

import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { WithoutGuard } from '../auth/guards/without.guard';

import { AuthMember } from '../auth/decorators/authMember.decorator';
import { Roles } from '../auth/decorators/roles.decorator';

import { MemberType } from '../../libs/enums/member.enum';
import { Message } from '../../libs/enums/common.enum';
import { shapeIntoMongoObjectId } from '../../libs/config';

@Resolver(() => Product)
export class ProductResolver {
	constructor(private readonly productService: ProductService) {}

	/* =========================================================
      SHOP (AGENT) — CREATE PRODUCT
  ========================================================= */

	@Roles(MemberType.AGENT)
	@UseGuards(AuthGuard, RolesGuard)
	@Mutation(() => Product)
	async createProduct(
		@Args('input') input: ProductInput,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Product> {
		input.memberId = memberId;
		return this.productService.createProduct(input);
	}

	/* =========================================================
      PUBLIC — GET PRODUCT (OPTIONAL AUTH)
  ========================================================= */

	@UseGuards(WithoutGuard)
	@Query(() => Product)
	async getProduct(
		@Args('productId') productIdStr: string,
		@AuthMember('_id') authMemberId: Types.ObjectId | null,
	): Promise<Product> {
		const productId = shapeIntoMongoObjectId(productIdStr);
		return this.productService.getProduct(authMemberId, productId);
	}

	/* =========================================================
      PUBLIC — LIST PRODUCTS (OPTIONAL AUTH)
  ========================================================= */

	@UseGuards(WithoutGuard)
	@Query(() => Products)
	async getProducts(
		@Args('input') input: ProductsInquiry,
		@AuthMember('_id') authMemberId: Types.ObjectId | null,
	): Promise<Products> {
		return this.productService.getProducts(authMemberId, input);
	}

	/* =========================================================
      USER — FAVORITES / VISITED
  ========================================================= */

	@UseGuards(AuthGuard)
	@Query(() => Products)
	async getFavorites(
		@Args('input') input: OrdinaryInquiry,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Products> {
		return this.productService.getFavorites(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Query(() => Products)
	async getVisited(
		@Args('input') input: OrdinaryInquiry,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Products> {
		return this.productService.getVisited(memberId, input);
	}

	/* =========================================================
      SHOP (AGENT) — UPDATE OWN PRODUCT
      (status changes like DELETE should be handled in service)
  ========================================================= */

	@Roles(MemberType.AGENT)
	@UseGuards(AuthGuard, RolesGuard)
	@Mutation(() => Product)
	async updateMyProduct(
		@Args('input') input: ProductUpdate,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Product> {
		input._id = shapeIntoMongoObjectId(input._id);
		return this.productService.updateMyProduct(memberId, input);
	}

	/* =========================================================
      SHOP (AGENT) — LIST OWN PRODUCTS BY STATUS
  ========================================================= */

	@Roles(MemberType.AGENT)
	@UseGuards(AuthGuard, RolesGuard)
	@Query(() => Products)
	async getMyProducts(
		@Args('input') input: ShopProductsInquiry,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Products> {
		return this.productService.getMyProducts(memberId, input);
	}

	/* =========================================================
      SOCIAL — LIKE PRODUCT
  ========================================================= */

	@UseGuards(AuthGuard)
	@Mutation(() => Product)
	async likeTargetProduct(
		@Args('productId') productIdStr: string,
		@AuthMember('_id') memberId: Types.ObjectId,
	): Promise<Product> {
		const productId = shapeIntoMongoObjectId(productIdStr);
		return this.productService.likeTargetProduct(memberId, productId);
	}

	/* =========================================================
      ADMIN — LIST / UPDATE / REMOVE
  ========================================================= */

	@Roles(MemberType.ADMIN)
	@UseGuards(AuthGuard, RolesGuard)
	@Query(() => Products)
	async getAllProductsByAdmin(@Args('input') input: AllProductsInquiry): Promise<Products> {
		return this.productService.getAllProductsByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(AuthGuard, RolesGuard)
	@Mutation(() => Product)
	async adminUpdateProduct(@Args('input') input: ProductUpdate): Promise<Product> {
		input._id = shapeIntoMongoObjectId(input._id as any) as Types.ObjectId;
		return this.productService.adminUpdateProduct(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(AuthGuard, RolesGuard)
	@Mutation(() => Product)
	async adminRemoveProduct(@Args('productId') productIdStr: string): Promise<Product> {
		const productId = shapeIntoMongoObjectId(productIdStr) as Types.ObjectId;
		return this.productService.adminRemoveProduct(productId);
	}
}
