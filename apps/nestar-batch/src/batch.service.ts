import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { MemberStatus, MemberType } from 'apps/nestar-api/src/libs/enums/member.enum';
import { ProductStatus } from 'apps/nestar-api/src/libs/enums/product.enum';

type ProductDoc = {
	_id: Types.ObjectId;
	productLikes: number;
	productViews: number;
	productRank: number;
	productStatus: ProductStatus;
};

type MemberDoc = {
	_id: Types.ObjectId;
	memberType: MemberType;
	memberStatus: MemberStatus;
	memberProducts?: number;
	memberArticles?: number;
	memberLikes?: number;
	memberViews?: number;
	memberRank: number;
};

@Injectable()
export class BatchService {
	private readonly logger = new Logger(BatchService.name);

	constructor(
		@InjectModel('Product') private readonly productModel: Model<ProductDoc>,
		@InjectModel('Member') private readonly memberModel: Model<MemberDoc>,
	) {}

	/**
	 * Reset ranks (safe, idempotent).
	 */
	public async batchRollback(): Promise<void> {
		const [p, m] = await Promise.all([
			this.productModel.updateMany({ productStatus: ProductStatus.ACTIVE }, { $set: { productRank: 0 } }),
			this.memberModel.updateMany(
				{ memberStatus: MemberStatus.ACTIVE, memberType: MemberType.AGENT },
				{ $set: { memberRank: 0 } },
			),
		]);

		this.logger.log(
			`Rollback done. Products matched=${p.matchedCount} modified=${p.modifiedCount}. ` +
				`Members matched=${m.matchedCount} modified=${m.modifiedCount}`,
		);
	}

	/**
	 * Rank formula:
	 * rank = likes*2 + views*1
	 *
	 * Uses aggregation + bulkWrite (fast).
	 */
	public async batchTopProducts(): Promise<void> {
		// compute ranks for ACTIVE products
		const ranked = await this.productModel
			.aggregate<{ _id: Types.ObjectId; rank: number }>([
				{ $match: { productStatus: ProductStatus.ACTIVE } },
				{
					$project: {
						rank: {
							$add: [
								{ $multiply: [{ $ifNull: ['$productLikes', 0] }, 2] },
								{ $multiply: [{ $ifNull: ['$productViews', 0] }, 1] },
							],
						},
					},
				},
			])
			.exec();

		if (!ranked.length) {
			this.logger.warn('No ACTIVE products found to rank.');
			return;
		}

		const ops = ranked.map((r) => ({
			updateOne: {
				filter: { _id: r._id },
				update: { $set: { productRank: r.rank } },
			},
		}));

		const res = await this.productModel.bulkWrite(ops, { ordered: false });
		this.logger.log(`TopProducts done. matched=${res.matchedCount} modified=${res.modifiedCount}`);
	}

	/**
	 * Shop rank formula:
	 * rank = products*5 + articles*3 + likes*2 + views*1
	 */
	public async batchTopShops(): Promise<void> {
		const ranked = await this.memberModel
			.aggregate<{ _id: Types.ObjectId; rank: number }>([
				{
					$match: {
						memberType: MemberType.AGENT,
						memberStatus: MemberStatus.ACTIVE,
					},
				},
				{
					$project: {
						rank: {
							$add: [
								{ $multiply: [{ $ifNull: ['$memberProducts', 0] }, 5] },
								{ $multiply: [{ $ifNull: ['$memberArticles', 0] }, 3] },
								{ $multiply: [{ $ifNull: ['$memberLikes', 0] }, 2] },
								{ $multiply: [{ $ifNull: ['$memberViews', 0] }, 1] },
							],
						},
					},
				},
			])
			.exec();

		if (!ranked.length) {
			this.logger.warn('No ACTIVE AGENT members found to rank.');
			return;
		}

		const ops = ranked.map((r) => ({
			updateOne: {
				filter: { _id: r._id },
				update: { $set: { memberRank: r.rank } },
			},
		}));

		const res = await this.memberModel.bulkWrite(ops, { ordered: false });
		this.logger.log(`TopShops done. matched=${res.matchedCount} modified=${res.modifiedCount}`);
	}

	public getHello(): string {
		return 'Welcome to Nestar BATCH Server!';
	}
}
