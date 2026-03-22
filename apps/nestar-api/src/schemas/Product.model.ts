import { Schema } from 'mongoose';
import { ProductCategory, ProductStatus, StoreCity } from '../libs/enums/product.enum'; // new file

const ProductSchema = new Schema(
	{
		productCategory: {
			type: String,
			enum: ProductCategory,
			required: true,
		},

		productStatus: {
			type: String,
			enum: ProductStatus,
			default: ProductStatus.PENDING,
		},

		storeCity: {
			type: String,
			enum: StoreCity,
			required: true,
		},

		storeAddress: {
			type: String,
			required: true,
			trim: true,
		},

		productTitle: {
			type: String,
			required: true,
			trim: true,
		},

		brand: {
			type: String,
			required: true,
			trim: true,
		},

		model: {
			type: String,
			required: true,
			trim: true,
		},

		productPrice: {
			type: Number,
			required: true,
			min: 0,
		},

		currency: {
			type: String,
			default: 'KRW',
		},

		stockQty: {
			type: Number,
			default: 0,
			min: 0,
		},

		warrantyMonths: {
			type: Number,
			default: 12,
			min: 0,
		},

		pickupAvailable: {
			type: Boolean,
			default: true,
		},

		deliveryAvailable: {
			type: Boolean,
			default: false,
		},

		deliveryFee: {
			type: Number,
			default: 0,
			min: 0,
		},

		productImages: {
			type: [String],
			required: true,
		},

		productDesc: {
			type: String,
			default: '',
		},

		// SPECS (category-specific; flexible but structured)
		specs: {
			type: Schema.Types.Mixed,
			default: {},
		},

		productViews: {
			type: Number,
			default: 0,
		},

		productLikes: {
			type: Number,
			default: 0,
		},

		productComments: {
			type: Number,
			default: 0,
		},

		productRank: {
			type: Number,
			default: 0,
		},

		sku: {
			type: String,
			trim: true,
		},

		memberId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Member',
		},

		// MODERATION fields
		approvedAt: { type: Date },
		rejectedAt: { type: Date },
		deletedAt: { type: Date },
	},
	{ timestamps: true, collection: 'products' },
);

// Practical indexes for marketplace filtering/search
ProductSchema.index({ productCategory: 1, storeCity: 1, brand: 1, model: 1, productPrice: 1 });
ProductSchema.index({ memberId: 1, productStatus: 1 });
ProductSchema.index({ memberId: 1, sku: 1 }, { unique: true, sparse: true });
ProductSchema.index({ memberId: 1, productCategory: 1, brand: 1, model: 1, productPrice: 1 });
ProductSchema.index({ productStatus: 1, createdAt: -1 });

export default ProductSchema;
