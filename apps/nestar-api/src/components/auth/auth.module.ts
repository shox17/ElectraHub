import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { HttpModule } from '@nestjs/axios';
import { JwtModule } from '@nestjs/jwt';

@Module({
	imports: [
		HttpModule,
		JwtModule.register({
			secret: process.env.ACCESS_TOKEN_SECRET || process.env.SECRET_TOKEN,
		}),
	],
	providers: [AuthService],
	exports: [AuthService],
})
export class AuthModule {}
