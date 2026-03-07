import { Logger } from '@nestjs/common';
import {
	OnGatewayConnection,
	OnGatewayDisconnect,
	OnGatewayInit,
	WebSocketGateway,
	WebSocketServer,
} from '@nestjs/websockets';
import { Server, WebSocket } from 'ws';
import * as url from 'url';
import { Types } from 'mongoose';

import { AuthService } from '../components/auth/auth.service';
import { MemberType } from '../libs/enums/member.enum';
import { shapeIntoMongoObjectId } from '../libs/config';
import { Notification } from '../libs/dto/notification/notification';

type SocketMember = {
	_id: Types.ObjectId;
	memberNick?: string;
	memberType?: MemberType;
} | null;

type GatewayEvent = 'info' | 'message' | 'getMessages' | 'notification';

interface MessagePayload {
	event: 'message';
	text: string;
	memberData: SocketMember;
}

interface InfoPayload {
	event: 'info';
	totalClients: number;
	memberData: SocketMember;
	action: 'joined' | 'left';
}

interface GetMessagesPayload {
	event: 'getMessages';
	list: MessagePayload[];
}

interface NotificationPayload {
	event: 'notification';
	notification: Notification;
}

type AnyOutgoing = InfoPayload | MessagePayload | GetMessagesPayload | NotificationPayload;

@WebSocketGateway({ transports: ['websocket'] })
export class SocketGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
	private readonly logger = new Logger('SocketEventsLogger');

	private total = 0;
	private clientAuthMap = new Map<WebSocket, SocketMember>();
	private messagesList: MessagePayload[] = [];

	constructor(private readonly authService: AuthService) {}

	@WebSocketServer()
	server!: Server;

	afterInit(server: Server) {
		this.logger.verbose(`WebSocket started (clients: ${this.total})`);
	}

	async handleConnection(client: WebSocket, req: any) {
		const authMember = await this.retrieveMember(req);

		this.total++;
		this.clientAuthMap.set(client, authMember);

		const clientNick = authMember?.memberNick ?? 'guest';
		this.logger.verbose(`Connected: ${clientNick} (clients: ${this.total})`);

		// Send message history to the new client only
		this.sendToClient(client, { event: 'getMessages', list: this.messagesList });

		// Notify everyone
		this.emitAll({
			event: 'info',
			totalClients: this.total,
			memberData: authMember,
			action: 'joined',
		});

		// ✅ ws-native incoming message handler
		client.on('message', async (raw) => {
			const text = raw.toString();
			let payloadText = text;

			try {
				const maybeJson = JSON.parse(text);

				// 🚨 IGNORING APOLLO'S SYSTEM MESSAGES 🚨
				if (maybeJson.type === 'connection_init' || maybeJson.type === 'ping') {
					// Optional: send a connection_ack back so Apollo knows it's connected
					client.send(JSON.stringify({ type: 'connection_ack' }));
					return;
				}

				if (typeof maybeJson?.text === 'string') payloadText = maybeJson.text;
			} catch {
				// ignore, plain text
			}

			// Only process actual chat messages
			await this.onClientMessage(client, payloadText);
		});

		client.on('error', (err) => {
			this.logger.error(`Client error (${clientNick}): ${err?.message ?? err}`);
		});
	}

	handleDisconnect(client: WebSocket) {
		const authMember = this.clientAuthMap.get(client) ?? null;

		this.clientAuthMap.delete(client);
		this.total = Math.max(0, this.total - 1);

		const clientNick = authMember?.memberNick ?? 'guest';
		this.logger.warn(`Disconnected: ${clientNick} (clients: ${this.total})`);

		// Notify everyone except the leaving socket
		this.broadcastExcept(client, {
			event: 'info',
			totalClients: this.total,
			memberData: authMember,
			action: 'left',
		});
	}

	public notifyMember(memberId: Types.ObjectId, notification: any) {
		const payload: NotificationPayload = {
			event: 'notification',
			notification,
		};

		// send to every connected client where auth _id matches
		this.server.clients.forEach((client) => {
			const auth = this.clientAuthMap.get(client as any) ?? null;
			if (!auth?._id) return;

			if (auth._id.toString() === memberId.toString()) {
				this.sendToClient(client as any, payload);
			}
		});
	}

	private async onClientMessage(client: WebSocket, payload: string): Promise<void> {
		const authMember = this.clientAuthMap.get(client) ?? null;

		const newMsg: MessagePayload = {
			event: 'message',
			text: payload,
			memberData: authMember,
		};

		this.messagesList.push(newMsg);
		// keep last 5 messages
		if (this.messagesList.length > 5) this.messagesList.splice(0, this.messagesList.length - 5);

		const clientNick = authMember?.memberNick ?? 'guest';
		this.logger.verbose(`Message from ${clientNick}: ${payload}`);

		this.emitAll(newMsg);
	}

	/**
	 * Auth retrieval:
	 * - Prefer Authorization: Bearer <token>
	 * - Fallback to query ?token=...
	 */
	private async retrieveMember(req: any): Promise<SocketMember> {
		try {
			const authHeader: string | undefined = req?.headers?.authorization || req?.headers?.Authorization;

			let token: string | undefined;

			if (authHeader?.startsWith('Bearer ')) {
				token = authHeader.slice('Bearer '.length).trim();
			} else {
				const parsedUrl = url.parse(req.url, true);
				token = parsedUrl.query?.token as string | undefined;
			}

			if (!token) return null;

			// verifyToken returns AuthPayload (NOT Member)
			const payload: any = await this.authService.verifyToken(token);

			// Map payload -> SocketMember
			// If payload._id is already an ObjectId string, this will normalize to Types.ObjectId
			const memberId = payload?._id ? shapeIntoMongoObjectId(payload._id) : null;
			if (!memberId) return null;

			return {
				_id: memberId,
				memberNick: payload?.memberNick, // if token contains it
				memberType: payload?.memberType, // if token contains it
			};
		} catch (error) {
			this.logger.warn(`Auth failed: ${(error as any)?.message ?? error}`);
			return null;
		}
	}

	/* =======================
     SEND HELPERS
  ======================= */

	private sendToClient(client: WebSocket, message: AnyOutgoing) {
		if (client.readyState === WebSocket.OPEN) {
			client.send(JSON.stringify(message));
		}
	}

	// All clients
	private emitAll(message: AnyOutgoing) {
		this.server.clients.forEach((client) => {
			if (client.readyState === WebSocket.OPEN) {
				client.send(JSON.stringify(message));
			}
		});
	}

	// All except one client
	private broadcastExcept(sender: WebSocket, message: AnyOutgoing) {
		this.server.clients.forEach((client) => {
			if (client !== sender && client.readyState === WebSocket.OPEN) {
				client.send(JSON.stringify(message));
			}
		});
	}
}
