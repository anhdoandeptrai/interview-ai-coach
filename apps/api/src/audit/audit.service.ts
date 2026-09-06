import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type AuditRecord = {
  actorId?: string;
  action: string;
  target?: string;
  requestId?: string;
  result?: string;
  metadata?: Prisma.InputJsonValue;
};

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  record(input: AuditRecord) {
    return this.prisma.auditLog.create({ data: input });
  }

  list(limit = 100, action?: string) {
    return this.prisma.auditLog.findMany({
      where: action ? { action } : undefined,
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 200),
      include: { actor: { select: { id: true, email: true, displayName: true } } },
    });
  }

  async exportCsv(limit = 200, action?: string) {
    const items = await this.list(limit, action);
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = ['createdAt', 'action', 'actorEmail', 'actorName', 'target', 'result', 'metadata'];
    const rows = items.map((item) => [
      item.createdAt.toISOString(),
      item.action,
      item.actor?.email,
      item.actor?.displayName,
      item.target,
      item.result,
      item.metadata ? JSON.stringify(item.metadata) : '',
    ].map(escape).join(','));
    return [header.join(','), ...rows].join('\n');
  }
}
