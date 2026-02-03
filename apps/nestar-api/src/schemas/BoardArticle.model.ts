import { Schema } from 'mongoose';
import { ArticleGroup, BoardArticleCategory, BoardArticleStatus } from '../libs/enums/board-article.enum';

const BoardArticleSchema = new Schema(
	{
		articleCategory: {
			type: String,
			enum: BoardArticleCategory,
			required: true,
			index: true,
		},

		articleGroup: {
			type: String,
			enum: ArticleGroup,
			required: true,
			index: true,
		},

		articleStatus: {
			type: String,
			enum: BoardArticleStatus,
			default: BoardArticleStatus.ACTIVE,
			index: true,
		},

		articleTitle: {
			type: String,
			required: true,
			trim: true,
		},

		articleContent: {
			type: String,
			required: true,
			trim: true,
		},

		articleImage: {
			type: String,
			default: '',
		},

		articleRefId: {
			type: Schema.Types.ObjectId,
			default: null,
			index: true,
		},

		articleTags: {
			type: [String],
			default: [],
			set: (tags: string[]) => (tags || []).map((t) => t.trim().toLowerCase()).filter(Boolean),
		},

		articleLikes: {
			type: Number,
			default: 0,
		},

		articleViews: {
			type: Number,
			default: 0,
		},

		articleComments: {
			type: Number,
			default: 0,
		},

		memberId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Member',
			index: true,
		},
	},
	{ timestamps: true, collection: 'boardArticles' },
);

BoardArticleSchema.index({ articleStatus: 1, articleCategory: 1, createdAt: -1 });
BoardArticleSchema.index({ memberId: 1, createdAt: -1 });
BoardArticleSchema.index({ articleGroup: 1, articleRefId: 1, createdAt: -1 });
BoardArticleSchema.index({ articleTitle: 'text', articleContent: 'text' });

export default BoardArticleSchema;
