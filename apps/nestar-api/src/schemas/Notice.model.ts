import { Schema } from 'mongoose';
import { NoticeCategory, NoticeStatus } from '../libs/enums/notice.enum';

const NoticeSchema = new Schema(
	{
		noticeCategory: {
			type: String,
			enum: NoticeCategory,
			required: true,
		},

		noticeStatus: {
			type: String,
			enum: NoticeStatus,
			default: NoticeStatus.ACTIVE,
			index: true,
		},

		noticeTitle: {
			type: String,
			required: true,
			trim: true,
			minlength: 3,
			maxlength: 120,
		},

		noticeContent: {
			type: String,
			required: true,
			trim: true,
			minlength: 3,
			maxlength: 10000,
		},

		isPinned: {
			type: Boolean,
			default: false,
			index: true,
		},

		displayOrder: {
			type: Number,
			default: 0,
			index: true,
		},

		authorId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Member',
			index: true,
		},
	},
	{ timestamps: true, collection: 'notices' },
);

NoticeSchema.index({ noticeStatus: 1, noticeCategory: 1, createdAt: -1 });
NoticeSchema.index({
	noticeStatus: 1,
	isPinned: -1,
	displayOrder: -1,
	createdAt: -1,
});

export default NoticeSchema;
