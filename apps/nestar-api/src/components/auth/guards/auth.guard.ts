import { BadRequestException, CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

import { AuthService } from '../auth.service';
import { Message } from 'apps/nestar-api/src/libs/enums/common.enum';
import { MemberStatus } from 'apps/nestar-api/src/libs/enums/member.enum';

@Injectable()
export class AuthGuard implements CanActivate {
	constructor(private readonly authService: AuthService) {}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		console.info('--- @guard() Authentication [AuthGuard] ---');

		const request = this.getRequest(context);

		const bearerToken: string | undefined = request?.headers?.authorization || request?.headers?.Authorization;

		if (!bearerToken) throw new BadRequestException(Message.TOKEN_NOT_EXIST);

		const tokenParts = bearerToken.split(' ');
		const token = tokenParts.length === 2 ? tokenParts[1] : undefined;

		if (!token) throw new BadRequestException(Message.TOKEN_NOT_EXIST);

		const authMember = await this.authService.verifyToken(token);

		if (!authMember) {
			throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		}

		// ✅ BLOCK / DELETE protection
		if (authMember.memberStatus !== MemberStatus.ACTIVE) {
			throw new UnauthorizedException(Message.BLOCKED_USER);
		}

		console.log('memberNick[auth] =>', authMember.memberNick);

		// Keep compatibility with your AuthMember decorator
		if (!request.body) request.body = {};
		request.body.authMember = authMember;

		return true;
	}

	private getRequest(context: ExecutionContext): any {
		try {
			const gqlCtx = GqlExecutionContext.create(context);
			const req = gqlCtx.getContext()?.req;
			if (req) return req;
		} catch {
			// Not GraphQL
		}

		return context.switchToHttp().getRequest();
	}
}
