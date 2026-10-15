import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

export type NotificationInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Prisma.InputJsonValue;
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService, private readonly realtime: RealtimeService) {}

  async list(userId: string, limit = 50) {
    const take = Math.min(Math.max(limit, 1), 100);
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { items, unreadCount };
  }

  async create(input: NotificationInput) {
    const notification = await this.prisma.notification.create({ data: input });
    this.realtime.publishForUser(notification.userId, 'notification.created', { notification });
    return notification;
  }

  async createMany(inputs: NotificationInput[]) {
    if (!inputs.length) return { count: 0 };
    const result = await this.prisma.notification.createMany({ data: inputs });
    for (const input of inputs) {
      this.realtime.publishForUser(input.userId, 'notification.created', {
        notification: { type: input.type, title: input.title, body: input.body, data: input.data ?? null },
      });
    }
    return result;
  }

  async markRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!notification) throw new NotFoundException({ code: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found' });
    const updated = await this.prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
    this.realtime.publishForUser(userId, 'notification.read', { notificationId: updated.id, readAt: updated.readAt });
    return updated;
  }

  async markAllRead(userId: string) {
    const readAt = new Date();
    const result = await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt } });
    this.realtime.publishForUser(userId, 'notification.read-all', { count: result.count, readAt });
    return result;
  }
}
