import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { OrderResolver } from './order.resolver';
import { OrderService } from './order.service';

import { AuthModule } from '../auth/auth.module';
import { MemberModule } from '../member/member.module';

import OrderSchema from '../../schemas/Order.model';
import OrderItemSchema from '../../schemas/OrderItem.model';
import ProductSchema from '../../schemas/Product.model';
import { NotificationModule } from '../notification/notification.module';

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: 'Order', schema: OrderSchema },
			{ name: 'OrderItem', schema: OrderItemSchema },
			{ name: 'Product', schema: ProductSchema },
		]),
		NotificationModule,
		AuthModule,
		MemberModule,
	],
	providers: [OrderResolver, OrderService],
	exports: [OrderService],
})
export class OrderModule {}
