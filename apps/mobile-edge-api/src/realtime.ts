import { DurableObject } from 'cloudflare:workers';
import type { Bindings, RealtimePushEvent } from './shared';

export class RealtimeHub extends DurableObject<Bindings> {
  constructor(ctx: DurableObjectState, env: Bindings) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket upgrade.', { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);

    return new Response(null, { status: 101, webSocket: client });
  }

  async publish(event: RealtimePushEvent): Promise<void> {
    const message = JSON.stringify(event);
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(message);
      } catch {
        socket.close(1011, 'Realtime delivery failed');
      }
    }
  }

  webSocketMessage(_socket: WebSocket, message: string | ArrayBuffer): void {
    // The only client message is an application-level heartbeat. Cloudflare
    // replies automatically through setWebSocketAutoResponse above.
    if (message !== 'ping') return;
  }

  webSocketClose(socket: WebSocket, code: number, reason: string): void {
    socket.close(code, reason);
  }

  webSocketError(socket: WebSocket): void {
    socket.close(1011, 'Realtime connection failed');
  }
}
