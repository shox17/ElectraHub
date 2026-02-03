import { Module } from '@nestjs/common';
import { InjectConnection, MongooseModule } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

@Module({
	imports: [
		MongooseModule.forRootAsync({
			useFactory: () => {
				if (!process.env.MONGO_DEV || !process.env.MONGO_PROD) {
					throw new Error('MongoDB env variables missing');
				}

				return {
					uri: process.env.NODE_ENV === 'production' ? process.env.MONGO_PROD : process.env.MONGO_DEV,

					retryAttempts: 5,
					retryDelay: 3000,
					serverSelectionTimeoutMS: 5000,
					socketTimeoutMS: 45000,
				};
			},
		}),
	],
	exports: [MongooseModule],
})
export class DatabaseModule {
	constructor(@InjectConnection() private readonly connection: Connection) {
		this.connection.on('connected', () => {
			console.log(`MongoDB connected → ${process.env.NODE_ENV === 'production' ? 'PRODUCTION' : 'DEVELOPMENT'}`);
		});

		this.connection.on('error', (err) => {
			console.error('MongoDB error:', err);
		});

		this.connection.on('disconnected', () => {
			console.warn('MongoDB disconnected');
		});
	}
}
