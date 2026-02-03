import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
	private readonly logger = new Logger(LoggingInterceptor.name);

	intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
		const start = Date.now();
		const requestType = context.getType<GqlContextType>();

		if (requestType !== 'graphql') return next.handle();

		const gqlCtx = GqlExecutionContext.create(context);
		const ctx = gqlCtx.getContext();
		const info = gqlCtx.getInfo();

		const req = ctx?.req;
		const body = req?.body || {};

		const operationName = body?.operationName || 'anonymous';
		const fieldName = info?.fieldName || 'unknown';
		const userId = req?.user?._id || req?.user?.id || null; // depends on your auth

		const safeBody = this.sanitize(body);

		this.logger.log(
			`REQ op=${operationName} field=${fieldName} user=${userId ?? '-'} body=${this.compact(safeBody)}`,
			'REQUEST',
		);

		return next.handle().pipe(
			tap((data) => {
				const ms = Date.now() - start;
				// Avoid logging full response payloads (can be huge)
				this.logger.log(`RES op=${operationName} field=${fieldName} ${ms}ms`, 'RESPONSE');
			}),
		);
	}

	private sanitize(input: any): any {
		// Deep clone-ish + remove sensitive keys
		const blockedKeys = new Set([
			'memberPassword',
			'password',
			'authorization',
			'Authorization',
			'token',
			'accessToken',
			'refreshToken',
			'cookie',
			'cookies',
		]);

		const walk = (obj: any): any => {
			if (obj === null || obj === undefined) return obj;
			if (Array.isArray(obj)) return obj.map(walk);
			if (typeof obj !== 'object') return obj;

			const out: any = {};
			for (const [k, v] of Object.entries(obj)) {
				if (blockedKeys.has(k)) {
					out[k] = '[REDACTED]';
				} else {
					out[k] = walk(v);
				}
			}
			return out;
		};

		return walk(input);
	}

	private compact(obj: any, maxLen = 300): string {
		try {
			const s = JSON.stringify(obj);
			return s.length > maxLen ? s.slice(0, maxLen) + '…' : s;
		} catch {
			return '[Unserializable]';
		}
	}
}
