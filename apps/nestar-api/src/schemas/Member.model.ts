import { Schema } from 'mongoose';
import { MemberAuthType, MemberStatus, MemberType } from '../libs/enums/member.enum';
import { StoreCity } from '../libs/enums/product.enum';

const ShopProfileSchema = new Schema(
	{
		shopName: { type: String, trim: true },

		shopCity: { type: String, enum: StoreCity, required: true },

		shopAddress: { type: String, trim: true },

		shopBusinessNumber: { type: String, trim: true },

		pickupAvailable: { type: Boolean, default: false },

		deliveryAvailable: { type: Boolean, default: false },

		isVerified: { type: Boolean, default: false },

		verifiedAt: { type: Date, default: null },

		ratingAvg: { type: Number, default: 0, min: 0, max: 5 },

		totalReviews: { type: Number, default: 0, min: 0 },
	},
	{ _id: false }, // embedded doc, no separate _id
);

const MemberSchema = new Schema(
	{
		// ===== AUTH / ROLE =====
		memberType: {
			type: String,
			enum: MemberType, // USER | AGENT | ADMIN
			default: MemberType.USER,
			index: true,
		},

		memberStatus: {
			type: String,
			enum: MemberStatus, // ACTIVE | BLOCK | DELETE
			default: MemberStatus.ACTIVE,
			index: true,
		},

		memberAuthType: {
			type: String,
			enum: MemberAuthType, // PHONE | EMAIL | TELEGRAM
			default: MemberAuthType.PHONE,
		},

		memberPhone: {
			type: String,
			required: true,
			index: { unique: true, sparse: true },
			trim: true,
		},

		memberNick: {
			type: String,
			required: true,
			index: { unique: true, sparse: true },
			trim: true,
		},

		memberPassword: {
			type: String,
			select: false,
			required: true,
		},

		memberFullName: {
			type: String,
			trim: true,
			default: '',
		},

		memberImage: {
			type: String,
			default: '',
		},

		memberAddress: {
			type: String,
			trim: true,
			default: '',
		},

		memberDesc: {
			type: String,
			default: '',
		},

		// ===== SHOP PROFILE (ONLY FOR AGENT) =====
		// For USER/ADMIN this field should be undefined (not stored) unless you explicitly set it.
		shopProfile: {
			type: ShopProfileSchema,
			default: undefined,
		},

		// ===== COUNTERS =====
		memberProducts: { type: Number, default: 0, min: 0 }, // products listed by AGENT
		memberArticles: { type: Number, default: 0, min: 0 },
		memberFollowers: { type: Number, default: 0, min: 0 },
		memberFollowings: { type: Number, default: 0, min: 0 },
		memberPoints: { type: Number, default: 0, min: 0 },
		memberLikes: { type: Number, default: 0, min: 0 },
		memberViews: { type: Number, default: 0, min: 0 },
		memberComments: { type: Number, default: 0, min: 0 },
		memberRank: { type: Number, default: 0, min: 0 },
		memberWarnings: { type: Number, default: 0, min: 0 },
		memberBlocks: { type: Number, default: 0, min: 0 },

		deletedAt: { type: Date, default: null },
	},
	{ timestamps: true, collection: 'members' },
);

// Helpful indexes for common queries
MemberSchema.index({ memberType: 1, memberStatus: 1 });
MemberSchema.index({ 'shopProfile.isVerified': 1, memberType: 1 }); // find verified shops fast

export default MemberSchema;
