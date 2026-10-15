import { Injectable, MessageEvent, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import IORedis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { Observable, Subject, finalize, interval, map, merge, startWith } from 'rxjs';

export type RealtimeEvent = {
  id: string;
  type: string;
  userId?: string;
  data: unknown;
  occurredAt: string;
};

type WireEvent = RealtimeEvent & {
  audience: 'USER' | 'GLOBAL';
  sourceId?: string;
};

/**
 * Server-sent events are used as the first realtime transport. Commands still
 * go through the authenticated REST API, while this service only fan-outs
 * committed changes to connected clients. REST polling remains the recovery
 * path after a disconnect or Render sleep.
 */
@Injectable()
export class RealtimeService implements OnModuleInit, OnModuleDestroy {
  private readonly channel = 'interview:realtime:v1';
  private readonly sourceId = randomUUID();
  private readonly global = new Subject<RealtimeEvent>();
  private readonly users = new Map<string, Subject<RealtimeEvent>>();
  private readonly userConnections = new Map<string, number>();
  private readonly publisher: IORedis;
  private readonly subscriber: IORedis;
  private subscribed = false;
  private subscribeInFlight: Promise<void> | null = null;

  constructor(config: ConfigService) {
    const redisUrl = config.get<string>('REDIS_URL', 'redis://localhost:6379');
    this.publisher = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    this.subscriber = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    this.publisher.on('error', (error) => console.error(JSON.stringify({ event: 'realtime.publisher.error', error: error.message })));
    this.subscriber.on('error', (error) => console.error(JSON.stringify({ event: 'realtime.subscriber.error', error: error.message })));
    this.subscriber.on('message', (_channel, payload) => {
      try {
        const event = JSON.parse(payload) as WireEvent;
        if (event.sourceId !== this.sourceId) this.dispatch(event);
      } catch {
        console.error(JSON.stringify({ event: 'realtime.invalid-event' }));
      }
    });
    this.subscriber.on('close', () => { this.subscribed = false; });
    this.subscriber.on('ready', () => { void this.ensureSubscription(); });
  }

  async onModuleInit() {
    await this.ensureSubscription();
  }

  private async ensureSubscription() {
    if (this.subscribed) return;
    if (!this.subscribeInFlight) {
      this.subscribeInFlight = this.subscriber.subscribe(this.channel)
        .then(() => { this.subscribed = true; })
        .catch((error) => {
          // REST remains available if Redis is temporarily unavailable. The
          // ready handler retries when the connection comes back.
          console.error(JSON.stringify({ event: 'realtime.subscribe.failed', error: error instanceof Error ? error.message : String(error) }));
        })
        .finally(() => { this.subscribeInFlight = null; });
    }
    await this.subscribeInFlight;
  }

  stream(userId: string): Observable<MessageEvent> {
    const userEvents = this.userSubject(userId);
    this.userConnections.set(userId, (this.userConnections.get(userId) ?? 0) + 1);
    const heartbeat$ = interval(25000).pipe(
      map((): RealtimeEvent => ({
        id: randomUUID(),
        type: 'heartbeat',
        data: { serverTime: new Date().toISOString() },
        occurredAt: new Date().toISOString(),
      })),
    );
    return merge(
      userEvents.asObservable(),
      this.global.asObservable(),
      heartbeat$,
    ).pipe(
      startWith({
        id: randomUUID(),
        type: 'connected',
        userId,
        data: { transport: 'sse', version: 'v1' },
        occurredAt: new Date().toISOString(),
      }),
      map((event) => this.toMessage(event)),
      finalize(() => this.releaseUserStream(userId, userEvents)),
    );
  }

  publishForUser(userId: string, type: string, data: unknown) {
    void this.publish({
      audience: 'USER',
      userId,
      type,
      data,
    });
  }

  publishGlobal(type: string, data: unknown) {
    void this.publish({
      audience: 'GLOBAL',
      type,
      data,
    });
  }

  private userSubject(userId: string) {
    let subject = this.users.get(userId);
    if (!subject) {
      subject = new Subject<RealtimeEvent>();
      this.users.set(userId, subject);
    }
    return subject;
  }

  private dispatch(event: WireEvent) {
    const normalized: RealtimeEvent = {
      id: event.id,
      type: event.type,
      userId: event.userId,
      data: event.data,
      occurredAt: event.occurredAt,
    };
    if (event.audience === 'GLOBAL') this.global.next(normalized);
    if (event.audience === 'USER' && event.userId) this.users.get(event.userId)?.next(normalized);
  }

  private releaseUserStream(userId: string, subject: Subject<RealtimeEvent>) {
    const connections = (this.userConnections.get(userId) ?? 1) - 1;
    if (connections > 0) {
      this.userConnections.set(userId, connections);
      return;
    }
    this.userConnections.delete(userId);
    if (this.users.get(userId) === subject) {
      this.users.delete(userId);
      subject.complete();
    }
  }

  private toMessage(event: RealtimeEvent): MessageEvent {
    const data = event.data !== null && typeof event.data === 'object'
      ? event.data as object
      : JSON.stringify(event.data);
    return { id: event.id, type: event.type, data };
  }

  private async publish(input: Omit<WireEvent, 'id' | 'occurredAt' | 'sourceId'>) {
    const event: WireEvent = {
      ...input,
      id: randomUUID(),
      occurredAt: new Date().toISOString(),
      sourceId: this.sourceId,
    };
    this.dispatch(event);
    try {
      await this.publisher.publish(this.channel, JSON.stringify(event));
    } catch (error) {
      // Local subscribers already received the event. REST remains the source
      // of truth when cross-process Redis fan-out is unavailable.
      console.error(JSON.stringify({ event: 'realtime.publish.failed', type: event.type, error: error instanceof Error ? error.message : String(error) }));
    }
  }

  async onModuleDestroy() {
    this.global.complete();
    for (const subject of this.users.values()) subject.complete();
    await Promise.allSettled([this.publisher.quit(), this.subscriber.quit()]);
  }
}
