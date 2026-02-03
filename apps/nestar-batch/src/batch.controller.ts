import { Controller, Get, Logger } from '@nestjs/common';
import { BatchService } from './batch.service';
import { Cron, Timeout } from '@nestjs/schedule';
import { BATCH_ROLLBACK, BATCH_TOP_PRODUCTS, BATCH_TOP_SHOPS } from './lib/config';

@Controller()
export class BatchController {
	private readonly logger = new Logger(BatchController.name);

	constructor(private readonly batchService: BatchService) {}

	@Timeout(1000)
	handleTimeout() {
		this.logger.log('BATCH SERVER READY!');
	}

	@Cron('0 0 1 * * *', { name: BATCH_ROLLBACK })
	public async batchRollback() {
		this.logger.log(`[${BATCH_ROLLBACK}] started`);
		try {
			await this.batchService.batchRollback();
			this.logger.log(`[${BATCH_ROLLBACK}] finished`);
		} catch (err: any) {
			this.logger.error(`[${BATCH_ROLLBACK}] failed: ${err?.message ?? err}`, err?.stack);
		}
	}

	@Cron('20 0 1 * * *', { name: BATCH_TOP_PRODUCTS })
	public async batchTopProducts() {
		this.logger.log(`[${BATCH_TOP_PRODUCTS}] started`);
		try {
			await this.batchService.batchTopProducts();
			this.logger.log(`[${BATCH_TOP_PRODUCTS}] finished`);
		} catch (err: any) {
			this.logger.error(`[${BATCH_TOP_PRODUCTS}] failed: ${err?.message ?? err}`, err?.stack);
		}
	}

	@Cron('40 0 1 * * *', { name: BATCH_TOP_SHOPS })
	public async batchTopShops() {
		this.logger.log(`[${BATCH_TOP_SHOPS}] started`);
		try {
			await this.batchService.batchTopShops();
			this.logger.log(`[${BATCH_TOP_SHOPS}] finished`);
		} catch (err: any) {
			this.logger.error(`[${BATCH_TOP_SHOPS}] failed: ${err?.message ?? err}`, err?.stack);
		}
	}

	@Get()
	getHello(): string {
		return this.batchService.getHello();
	}
}
