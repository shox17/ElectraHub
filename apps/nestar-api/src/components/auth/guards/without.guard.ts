import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthService } from '../auth.service';

@Injectable()
export class WithoutGuard implements CanActivate {
	constructor(private readonly authService: AuthService) {}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		console.info('--- @guard() Authentication [WithoutGuard] ---');

		const request = this.getRequest(context);

		// Ensure body exists (GraphQL requests often have body, HTTP might not)
		if (!request.body) request.body = {};

		const bearerToken: string | undefined = request?.headers?.authorization || request?.headers?.Authorization;

		// default: guest
		request.body.authMember = null;

		if (!bearerToken) {
			console.log('memberNick[without] => none');
			return true;
		}

		const tokenParts = bearerToken.split(' ');
		const token = tokenParts.length === 2 ? tokenParts[1] : undefined;

		if (!token) {
			console.log('memberNick[without] => none');
			return true;
		}

		try {
			const authMember = await this.authService.verifyToken(token);
			request.body.authMember = authMember ?? null;
		} catch {
			request.body.authMember = null;
		}

		console.log('memberNick[without] =>', request.body.authMember?.memberNick ?? 'none');
		return true;
	}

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
