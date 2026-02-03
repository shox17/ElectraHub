import { BadRequestException, CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';

import { AuthService } from '../auth.service';
import { Message } from 'apps/nestar-api/src/libs/enums/common.enum';

@Injectable()
export class RolesGuard implements CanActivate {
	constructor(
		private readonly reflector: Reflector,
		private readonly authService: AuthService,
	) {}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		const roles = this.reflector.get<string[]>('roles', context.getHandler());
		if (!roles || roles.length === 0) return true;

		console.info(`--- @guard() Authentication [RolesGuard]: ${roles.join(', ')} ---`);

		const request = this.getRequest(context);

		const bearerToken: string | undefined = request?.headers?.authorization || request?.headers?.Authorization;

		if (!bearerToken) throw new BadRequestException(Message.TOKEN_NOT_EXIST);

		const tokenParts = bearerToken.split(' ');
		const token = tokenParts.length === 2 ? tokenParts[1] : undefined;

		if (!token) throw new BadRequestException(Message.TOKEN_NOT_EXIST);

		const authMember = await this.authService.verifyToken(token);

		const hasPermission = !!authMember && roles.includes(authMember.memberType);
		if (!hasPermission) throw new ForbiddenException(Message.ONLY_SPECIFIC_ROLES_ALLOWED);

		// keep your existing behavior for AuthMember decorator compatibility
		if (!request.body) request.body = {};
		request.body.authMember = authMember;

		return true;
	}

	/**
	 * Safely resolve request object for GraphQL or HTTP without
	 * comparing contextType to "graphql" (avoids TS overlap error).
	 */
	private getRequest(context: ExecutionContext): any {
		try {
			const gqlCtx = GqlExecutionContext.create(context);
			const req = gqlCtx.getContext()?.req;
			if (req) return req;
		} catch {
			// not graphql
		}
		return context.switchToHttp().getRequest();
	}
}
