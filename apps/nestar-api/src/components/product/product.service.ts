import {
	BadRequestException,
	ForbiddenException,
	forwardRef,
	Inject,
	Injectable,
	InternalServerErrorException,
	NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, HydratedDocument } from 'mongoose';

import { Product, Products } from '../../libs/dto/product/product';
import {
	ProductInput,
	ProductsInquiry,
	ShopProductsInquiry,
	OrdinaryInquiry,
	AllProductsInquiry,
} from '../../libs/dto/product/product.input';
import { ProductUpdate } from '../../libs/dto/product/product.update';

import { Direction, Message } from '../../libs/enums/common.enum';
import { ProductCategory, ProductStatus, StoreCity } from '../../libs/enums/product.enum';

import { MemberService } from '../member/member.service';
import { ViewService } from '../view/view.service';
import { LikeService } from '../like/like.service';

import { StatisticModifier, T } from '../../libs/types/common';
import { LikeInput } from '../../libs/dto/like/like.input';
import { LikeGroup } from '../../libs/enums/like.enum';
import { ViewGroup } from '../../libs/enums/view.enum';

import { lookupAuthMemberLiked, lookupMember, shapeIntoMongoObjectId } from '../../libs/config';

@Injectable()
export class ProductService {
	constructor(
		@InjectModel('Product') private readonly productModel: Model<Product>,
		@Inject(forwardRef(() => MemberService))
		private readonly memberService: MemberService,
		private readonly viewService: ViewService,
		@Inject(forwardRef(() => LikeService))
		private readonly likeService: LikeService,
	) {}

	/* =========================
      CREATE (SHOP)
  ========================= */

	async createProduct(input: ProductInput): Promise<Product> {
		try {
			const created = await this.productModel.create(input);

			// seller stats
			await this.memberService.memberStatsEditor({
				_id: shapeIntoMongoObjectId(created.memberId),
				targetKey: 'memberProducts',
				modifier: 1,
			});

			return created as Product;
		} catch (err: any) {
			throw new BadRequestException(Message.CREATE_FAILED);
		}
	}

	/* =========================
      GET ONE (PUBLIC, OPTIONAL AUTH)
      - only ACTIVE/OUT_OF_STOCK should be visible
  ========================= */

	async getProduct(authMemberId: Types.ObjectId | null, productId: Types.ObjectId): Promise<Product> {
		const search: T = {
			_id: productId,
			productStatus: { $in: [ProductStatus.ACTIVE, ProductStatus.OUT_OF_STOCK] },
		};

		const target = await this.productModel.findOne(search).lean().exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const product = Object.assign(new Product(), target);

		if (authMemberId) {
			// view
			const newView = await this.viewService.recordView({
				memberId: authMemberId,
				viewRefId: productId,
				viewGroup: ViewGroup.PRODUCT,
			});

			if (newView) {
				await this.productStatsEditor({ _id: productId, targetKey: 'productViews', modifier: 1 });
				product.productViews = (product.productViews ?? 0) + 1;
			}

			// like existence
			product.meLiked = await this.likeService.checkLikeExistence({
				memberId: authMemberId,
				likeRefId: productId,
				likeGroup: LikeGroup.PRODUCT,
			});
		}

		// seller info
		const sellerId = shapeIntoMongoObjectId(product.memberId);
		product.memberData = await this.memberService.getMember(null, sellerId);

		return product;
	}

	/* =========================
      UPDATE (SHOP)
      - shop can update their own products
      - shop cannot set ACTIVE/REJECTED (admin-only)
      - DELETE sets deletedAt
  ========================= */

	async updateMyProduct(memberId: Types.ObjectId, input: ProductUpdate): Promise<Product> {
		const { _id, productStatus } = input;

		// block admin-only statuses from shop
		if (productStatus === ProductStatus.ACTIVE || productStatus === ProductStatus.REJECTED) {
			throw new ForbiddenException(Message.NOT_ALLOWED_REQUEST);
		}

		const search: T = {
			_id,
			memberId,
			productStatus: { $ne: ProductStatus.DELETE },
		};

		const updateDoc: any = { ...input };

		if (input.specs) {
			delete updateDoc.specs;
			Object.keys(input.specs).forEach((key) => {
				updateDoc[`specs.${key}`] = input.specs[key];
			});
		}

		// soft delete timestamp
		if (productStatus === ProductStatus.DELETE) {
			updateDoc.deletedAt = new Date();
		}

		// optional: if shop re-submits for approval
		// you can set productStatus=PENDING from UI and keep timestamps unchanged

		const updated = await this.productModel.findOneAndUpdate(search, updateDoc, { new: true }).exec();
		if (!updated) throw new InternalServerErrorException(Message.UPDATE_FAILED);

		// If it became DELETE, decrement seller products count
		if (productStatus === ProductStatus.DELETE) {
			await this.memberService.memberStatsEditor({
				_id: memberId,
				targetKey: 'memberProducts',
				modifier: -1,
			});
		}

		return updated as Product;
	}

	/* =========================
      PUBLIC LIST (MARKETPLACE, OPTIONAL AUTH)
      - only ACTIVE/OUT_OF_STOCK
  ========================= */

	async getProducts(authMemberId: Types.ObjectId | null, input: ProductsInquiry): Promise<Products> {
		const match: T = {
			productStatus: { $in: [ProductStatus.ACTIVE, ProductStatus.OUT_OF_STOCK] },
		};

		this.applyPublicSearch(match, input);

		const sortDirection = input?.direction === Direction.ASC ? 1 : -1;
		const sortField = input?.sort ?? 'createdAt';
		const sort: T = { [sortField]: sortDirection };

		const listPipeline: any[] = [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }];

		if (authMemberId) {
			listPipeline.push(lookupAuthMemberLiked(authMemberId, LikeGroup.PRODUCT));
		}

		// join seller
		listPipeline.push(lookupMember, { $unwind: '$memberData' });

		const result = await this.productModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: listPipeline,
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result[0] as Products;
	}

	private applyPublicSearch(match: T, input: ProductsInquiry): void {
		const s = input.search;

		if (s.memberId) match.memberId = shapeIntoMongoObjectId(s.memberId as any);

		if (s.storeCityList?.length) match.storeCity = { $in: s.storeCityList as StoreCity[] };
		if (s.categoryList?.length) match.productCategory = { $in: s.categoryList as ProductCategory[] };

		if (s.brand) match.brand = { $regex: new RegExp(s.brand, 'i') };
		if (s.model) match.model = { $regex: new RegExp(s.model, 'i') };

		// price range
		if (s.priceRange?.min != null || s.priceRange?.max != null) {
			match.productPrice = {};
			if (s.priceRange.min != null) match.productPrice.$gte = s.priceRange.min;
			if (s.priceRange.max != null) match.productPrice.$lte = s.priceRange.max;
		}

		// warranty range
		if (s.warrantyRange?.min != null || s.warrantyRange?.max != null) {
			match.warrantyMonths = {};
			if (s.warrantyRange.min != null) match.warrantyMonths.$gte = s.warrantyRange.min;
			if (s.warrantyRange.max != null) match.warrantyMonths.$lte = s.warrantyRange.max;
		}

		if (typeof s.pickupAvailable === 'boolean') match.pickupAvailable = s.pickupAvailable;
		if (typeof s.deliveryAvailable === 'boolean') match.deliveryAvailable = s.deliveryAvailable;

		// inStockOnly => stockQty > 0
		if (s.inStockOnly === true) match.stockQty = { $gt: 0 };

		// createdAt range
		if (s.createdAtRange?.start || s.createdAtRange?.end) {
			match.createdAt = {};
			if (s.createdAtRange.start) match.createdAt.$gte = new Date(s.createdAtRange.start);
			if (s.createdAtRange.end) match.createdAt.$lte = new Date(s.createdAtRange.end);
		}

		// free-text search
		if (s.text) {
			const rx = new RegExp(s.text, 'i');
			match.$or = [
				{ productTitle: { $regex: rx } },
				{ productDesc: { $regex: rx } },
				{ brand: { $regex: rx } },
				{ model: { $regex: rx } },
				{ sku: { $regex: rx } },
			];
		}
	}

	/* =========================
      SHOP LIST (AGENT)
      - shop sees their own products by status
  ========================= */

	async getMyProducts(memberId: Types.ObjectId, input: ShopProductsInquiry): Promise<Products> {
		const match: T = {
			memberId,
			productStatus: input.search.productStatus ?? { $ne: ProductStatus.DELETE },
		};

		const sortDirection = input?.direction === Direction.ASC ? 1 : -1;
		const sortField = input?.sort ?? 'createdAt';
		const sort: T = { [sortField]: sortDirection };

		const result = await this.productModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result[0] as Products;
	}

	/* =========================
      FAVORITES / VISITED
  ========================= */

	async getFavorites(memberId: Types.ObjectId, input: OrdinaryInquiry): Promise<Products> {
		// assumes LikeService already supports product favorites
		return this.likeService.getFavoriteProducts(memberId, input);
	}

	async getVisited(memberId: Types.ObjectId, input: OrdinaryInquiry): Promise<Products> {
		// assumes ViewService already supports product visited
		return this.viewService.getVisitedProducts(memberId, input);
	}

	/* =========================
      LIKE TOGGLE
  ========================= */

	async likeTargetProduct(memberId: Types.ObjectId, productId: Types.ObjectId): Promise<Product> {
		const target = await this.productModel
			.findOne({
				_id: productId,
				productStatus: { $in: [ProductStatus.ACTIVE, ProductStatus.OUT_OF_STOCK] },
			})
			.exec();

		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const input: LikeInput = {
			memberId,
			likeRefId: productId,
			likeGroup: LikeGroup.PRODUCT,
		};

		const modifier = await this.likeService.toggleLike(input);

		const updated = await this.productStatsEditor({
			_id: productId,
			targetKey: 'productLikes',
			modifier,
		});

		return updated;
	}

	/* =========================
      ADMIN LIST / UPDATE / REMOVE
  ========================= */

	async getAllProductsByAdmin(input: AllProductsInquiry): Promise<Products> {
		const { productStatus, storeCityList, categoryList } = input.search;

		const match: T = {};
		if (productStatus) match.productStatus = productStatus;
		if (storeCityList?.length) match.storeCity = { $in: storeCityList };
		if (categoryList?.length) match.productCategory = { $in: categoryList };

		const sortDirection = input?.direction === Direction.ASC ? 1 : -1;
		const sortField = input?.sort ?? 'createdAt';
		const sort: T = { [sortField]: sortDirection };

		const result = await this.productModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [
							{ $skip: (input.page - 1) * input.limit },
							{ $limit: input.limit },
							lookupMember,
							{ $unwind: '$memberData' },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		if (!result?.[0]) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result[0] as Products;
	}

	/**
	 * Admin update should be done with a dedicated Admin DTO in a real app.
	 * Here we keep it simple: reuse ProductUpdate but apply admin timestamps.
	 */
	async adminUpdateProduct(input: ProductUpdate): Promise<Product> {
		const { _id, productStatus } = input;

		const search: T = { _id };

		const updateDoc: any = { ...input };

		if (productStatus === ProductStatus.ACTIVE) {
			updateDoc.approvedAt = new Date();
			updateDoc.rejectedAt = null;
			updateDoc.deletedAt = null;
		}

		if (productStatus === ProductStatus.REJECTED) {
			updateDoc.rejectedAt = new Date();
		}

		if (productStatus === ProductStatus.DELETE) {
			updateDoc.deletedAt = new Date();
		}

		const updated = await this.productModel.findOneAndUpdate(search, updateDoc, { new: true }).exec();
		if (!updated) throw new InternalServerErrorException(Message.UPDATE_FAILED);

		// If admin deleted an item that wasn't deleted before, decrement seller products count
		if (productStatus === ProductStatus.DELETE) {
			await this.memberService.memberStatsEditor({
				_id: shapeIntoMongoObjectId(updated.memberId),
				targetKey: 'memberProducts',
				modifier: -1,
			});
		}

		return updated as Product;
	}

	/**
	 * Hard delete only if already soft-deleted
	 */
	async adminRemoveProduct(productId: Types.ObjectId): Promise<Product> {
		const removed = await this.productModel
			.findOneAndDelete({ _id: productId, productStatus: ProductStatus.DELETE })
			.exec();

		if (!removed) throw new InternalServerErrorException(Message.REMOVE_FAILED);
		return removed as Product;
	}

	/* =========================
      STATS EDITOR
  ========================= */

	async productStatsEditor(input: StatisticModifier): Promise<Product> {
		const { _id, targetKey, modifier } = input;

		const updated = await this.productModel
			.findByIdAndUpdate(_id, { $inc: { [targetKey]: modifier } }, { new: true })
			.exec();

		if (!updated) throw new InternalServerErrorException(Message.UPDATE_FAILED);
		return updated as Product;
	}
}
