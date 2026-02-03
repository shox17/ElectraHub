import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

export const AuthMember = createParamDecorator((data: string | undefined, context: ExecutionContext) => {
	let request: any;

	// Try GraphQL context first
	try {
		const gqlCtx = GqlExecutionContext.create(context);
		request = gqlCtx.getContext()?.req;
	} catch (e) {
		// Not GraphQL
	}

	// Fallback to HTTP context
	if (!request) {
		request = context.switchToHttp().getRequest();
	}

	// Support your existing implementation
	const member = request?.user || request?.authMember || request?.body?.authMember;

	if (!member) return null;

	return data ? member?.[data] : member;
});
