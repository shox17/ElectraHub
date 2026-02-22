// src/modules/cs/notice.service.ts
import {
	BadRequestException,
	ForbiddenException,
	Injectable,
	InternalServerErrorException,
	NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AllNoticesInquiry, NoticeInput, NoticesInquiry } from '../../libs/dto/notice/notice.input';
import { Notice, Notices } from '../../libs/dto/notice/notice';
import { Direction, Message } from '../../libs/enums/common.enum';
import { NoticeUpdate } from '../../libs/dto/notice/notice.update';
import { NoticeStatus } from '../../libs/enums/notice.enum';
import { T } from '../../libs/types/common';

@Injectable()
export class NoticeService {
	constructor(@InjectModel('Notice') private readonly noticeModel: Model<Notice>) {}

	/* =========================================================
	   ADMIN — CREATE
	========================================================= */

	async adminCreateNotice(input: NoticeInput): Promise<Notice> {
		try {
			const created: Notice = await this.noticeModel.create(input);

			return created as Notice;
		} catch (err: any) {
			if (err instanceof BadRequestException) throw err;
			throw new BadRequestException(Message.CREATE_FAILED);
		}
	}

	async adminUpdateNotice(input: NoticeUpdate): Promise<Notice> {
		try {
			const { _id } = input;

			const current = await this.noticeModel.findById(_id).lean<Notice>().exec();
			if (!current) throw new NotFoundException(Message.NO_DATA_FOUND);

			//  DELETE is final: block any update
			if (current.noticeStatus === NoticeStatus.DELETE) {
				throw new ForbiddenException(Message.NOT_ALLOWED_REQUEST);
			}

			// Build safe update doc (only defined fields)
			const updateDoc: T = {};

			if (input.noticeCategory !== undefined) updateDoc.noticeCategory = input.noticeCategory;
			if (input.noticeTitle !== undefined) updateDoc.noticeTitle = input.noticeTitle;
			if (input.noticeContent !== undefined) updateDoc.noticeContent = input.noticeContent;
			if (input.isPinned !== undefined) updateDoc.isPinned = input.isPinned;
			if (input.displayOrder !== undefined) updateDoc.displayOrder = input.displayOrder;

			// status update (HOLD/ACTIVE/DELETE)
			if (input.noticeStatus !== undefined) updateDoc.noticeStatus = input.noticeStatus;

			// protect immutable fields
			delete updateDoc._id;
			delete updateDoc.authorId;

			if (!Object.keys(updateDoc).length) {
				throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
			}

			const updated = await this.noticeModel.findOneAndUpdate({ _id }, updateDoc, { new: true }).exec();
			if (!updated) throw new InternalServerErrorException(Message.UPDATE_FAILED);

			return updated as Notice;
		} catch (err: any) {
			if (
				err instanceof BadRequestException ||
				err instanceof ForbiddenException ||
				err instanceof NotFoundException ||
				err instanceof InternalServerErrorException
			) {
				throw err;
			}
			throw new InternalServerErrorException(Message.UPDATE_FAILED);
		}
	}

	async adminRemoveNotice(noticeId: Types.ObjectId): Promise<Notice> {
		const removed = await this.noticeModel
			.findOneAndDelete({ _id: noticeId, noticeStatus: NoticeStatus.DELETE })
			.exec();

		if (!removed) throw new InternalServerErrorException(Message.REMOVE_FAILED);
		return removed as Notice;
	}

	/* =========================
      ADMIN LIST 
  ========================= */

	async adminGetNotices(input: AllNoticesInquiry): Promise<Notices> {
		try {
			const search = input.search;

			const match: T = {};
			if (search.noticeStatus) match.noticeStatus = search.noticeStatus;
			if (search.noticeCategory) match.noticeCategory = search.noticeCategory;

			if (search.text?.trim()) {
				const rx = new RegExp(search.text.trim(), 'i');
				match.$or = [{ noticeTitle: { $regex: rx } }, { noticeContent: { $regex: rx } }];
			}

			const sortDirection = input?.direction === Direction.ASC ? 1 : -1;
			const sortField = input?.sort ?? 'createdAt';
			const sort: T = { [sortField]: sortDirection };

			const result = await this.noticeModel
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
			return result[0] as Notices;
		} catch (err: any) {
			if (err instanceof NotFoundException) throw err;
			throw new BadRequestException(Message.SEARCH_FAILED);
		}
	}

	async adminGetNotice(noticeId: Types.ObjectId): Promise<Notice> {
		const notice = await this.noticeModel.findById(noticeId).lean<Notice>().exec();
		if (!notice) {
			throw new NotFoundException(Message.NO_DATA_FOUND);
		}
		return notice;
	}

	async getNotice(noticeId: Types.ObjectId): Promise<Notice> {
		const notice = await this.noticeModel
			.findOne({
				_id: noticeId,
				noticeStatus: NoticeStatus.ACTIVE,
			})
			.lean<Notice>()
			.exec();

		if (!notice) {
			throw new NotFoundException(Message.NO_DATA_FOUND);
		}

		return notice;
	}

	async getNotices(input: NoticesInquiry): Promise<Notices> {
		try {
			const s = input.search;

			const match: T = {
				noticeStatus: NoticeStatus.ACTIVE,
			};

			if (s.noticeCategory) {
				match.noticeCategory = s.noticeCategory;
			}

			if (s.text?.trim()) {
				const rx = new RegExp(s.text.trim(), 'i');
				match.$or = [{ noticeTitle: { $regex: rx } }, { noticeContent: { $regex: rx } }];
			}

			const sortDirection = input?.direction === Direction.ASC ? 1 : -1;

			// pinned priority sorting
			let sort: T = { isPinned: -1, displayOrder: -1, createdAt: -1 };

			if (input.sort) {
				if (input.sort === 'createdAt') {
					sort = { isPinned: -1, displayOrder: -1, createdAt: sortDirection };
				} else {
					sort = { [input.sort]: sortDirection };
				}
			}

			const result = await this.noticeModel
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

			if (!result?.[0]) {
				throw new NotFoundException(Message.NO_DATA_FOUND);
			}

			return result[0] as Notices;
		} catch (err: any) {
			if (err instanceof NotFoundException) throw err;
			throw new BadRequestException(Message.SEARCH_FAILED);
		}
	}
}
