import { Schema } from 'mongoose';
import { ViewGroup } from '../libs/enums/view.enum';

const ViewSchema = new Schema(
	{
		viewGroup: {
			type: String,
			enum: Object.values(ViewGroup),
			required: true,
			index: true
		},

		viewRefId: {
			type: Schema.Types.ObjectId,
			required: true,
			index: true
		},

		memberId: {
			type: Schema.Types.ObjectId,
			required: true,
			ref: 'Member',
			index: true
		},
	},
	{ timestamps: true, collection: 'views', versionKey: false },
);

ViewSchema.index({ memberId: 1, viewGroup: 1, viewRefId: 1 }, { unique: true });
ViewSchema.index({ viewGroup: 1, viewRefId: 1 });

export default ViewSchema;
