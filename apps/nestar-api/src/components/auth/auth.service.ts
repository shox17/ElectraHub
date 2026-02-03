import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { TokenExpiredError, JsonWebTokenError } from 'jsonwebtoken';
import { Types } from 'mongoose';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';

export interface AuthPayload {
	_id: Types.ObjectId;
	memberType: MemberType;
	memberStatus: MemberStatus;
	memberNick?: string;
}

@Injectable()
export class AuthService {
	constructor(private readonly jwtService: JwtService) {}

	async hashPassword(memberPassword: string): Promise<string> {
		const salt = await bcrypt.genSalt();
		return bcrypt.hash(memberPassword, salt);
	}

	async comparePassword(password: string, hashedPassword: string): Promise<boolean> {
		return bcrypt.compare(password, hashedPassword);
	}

	/**
	 * Keep JWT small and stable.
	 * Do NOT store entire member document in token.
	 */
	async createToken(member: any): Promise<string> {
		const payload: AuthPayload = {
			_id: shapeIntoMongoObjectId(member._id),
			memberType: member.memberType,
			memberStatus: member.memberStatus,
			memberNick: member.memberNick,
		};

		return this.jwtService.signAsync(payload);
	}

	async verifyToken(token: string): Promise<AuthPayload> {
		try {
			const payload = await this.jwtService.verifyAsync<AuthPayload>(token);

			payload._id = shapeIntoMongoObjectId(payload._id) as any;
			return payload;
		} catch (error) {
			if (error instanceof TokenExpiredError) {
				throw new UnauthorizedException('JWT token expired. Please login again.');
			}
			if (error instanceof JsonWebTokenError) {
				throw new UnauthorizedException('Invalid JWT token.');
			}
			throw error;
		}
	}
}
