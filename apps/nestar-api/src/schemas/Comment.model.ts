import { Schema } from 'mongoose';
import { CommentGroup, CommentStatus } from '../libs/enums/comment.enum';

const CommentSchema = new Schema(
	{
		commentStatus: {
			type: String,
			enum: CommentStatus,
			default: CommentStatus.ACTIVE,
		},

		commentGroup: {
			type: String,
			enum: CommentGroup, // PRODUCT | ARTICLE | MEMBER
			required: true,
			index: true,
		},

		commentContent: {
			type: String,
			required: true,
			trim: true,
		},

		// Target entity (product / article / shop)
		commentRefId: {
			type: Schema.Types.ObjectId,
			required: true,
			index: true,
		},

		// Author
		memberId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Member',
			index: true,
		},

		// NESTED COMMENT FIELD
		parentId: {
			type: Schema.Types.ObjectId,
			ref: 'Comment',
			default: null,
			index: true,
		},
	},
	{ timestamps: true, collection: 'comments' },
);

// Fast queries
CommentSchema.index({ commentGroup: 1, commentRefId: 1, parentId: 1, createdAt: 1 });
CommentSchema.index({ memberId: 1, createdAt: -1 });

export default CommentSchema;
