import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';

export type TranslationEntries = Record<string, string>;

@Injectable()
export class I18nService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async catalog(locale = 'en') {
    const requested = this.normalizeLocale(locale);
    const catalog = await this.prisma.translationCatalog.findFirst({ where: { locale: requested, isActive: true } });
    if (catalog) {
      if (requested === 'en') return this.toResponse(catalog);
      const fallback = await this.prisma.translationCatalog.findFirst({ where: { locale: 'en', isActive: true } });
      return { ...this.toResponse(catalog), entries: { ...(fallback ? this.asEntries(fallback.entries) : {}), ...this.asEntries(catalog.entries) } };
    }

    const fallback = requested === 'en' ? null : await this.prisma.translationCatalog.findFirst({ where: { locale: 'en', isActive: true } });
    if (fallback) return { ...this.toResponse(fallback), requestedLocale: requested, fallback: true };
    return { locale: requested, requestedLocale: requested, version: 0, name: requested, entries: {}, fallback: requested !== 'en' };
  }

  list() {
    return this.prisma.translationCatalog.findMany({
      orderBy: { locale: 'asc' },
      select: { id: true, locale: true, name: true, version: true, isActive: true, publishedAt: true, updatedAt: true, entries: true },
    }).then((items) => items.map((item) => ({ ...item, keyCount: Object.keys(this.asEntries(item.entries)).length })));
  }

  async importCatalog(actorId: string, input: { locale: string; name: string; entries: TranslationEntries; sourceFile?: string }) {
    const locale = this.normalizeLocale(input.locale);
    const entries = this.validateEntries(input.entries);
    const current = await this.prisma.translationCatalog.findUnique({ where: { locale } });
    const catalog = await this.prisma.translationCatalog.upsert({
      where: { locale },
      create: { locale, name: input.name.trim(), version: 1, entries: entries as Prisma.InputJsonValue, isActive: true, publishedAt: new Date() },
      update: { name: input.name.trim(), version: { increment: 1 }, entries: entries as Prisma.InputJsonValue, isActive: true, publishedAt: new Date() },
    });
    await this.audit.record({
      actorId,
      action: 'i18n.catalog.imported',
      target: locale,
      result: 'SUCCESS',
      metadata: { locale, version: catalog.version, keyCount: Object.keys(entries).length, sourceFile: input.sourceFile ?? null, previousVersion: current?.version ?? null },
    });
    return this.toResponse(catalog);
  }

  async remove(actorId: string, locale: string) {
    const normalized = this.normalizeLocale(locale);
    if (normalized === 'en') throw new BadRequestException('The English fallback catalog cannot be removed');
    const existing = await this.prisma.translationCatalog.findUnique({ where: { locale: normalized } });
    if (!existing) throw new NotFoundException('Translation catalog not found');
    await this.prisma.translationCatalog.delete({ where: { locale: normalized } });
    await this.audit.record({ actorId, action: 'i18n.catalog.deleted', target: normalized, result: 'SUCCESS' });
    return { success: true };
  }

  private normalizeLocale(locale: string) {
    const normalized = locale.trim();
    if (!/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(normalized)) throw new BadRequestException('Invalid locale');
    return normalized;
  }

  private validateEntries(entries: TranslationEntries) {
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw new BadRequestException('entries must be an object');
    const normalized: TranslationEntries = {};
    for (const [key, value] of Object.entries(entries)) {
      const cleanKey = key.trim();
      if (!cleanKey || cleanKey.length > 180) throw new BadRequestException('Translation keys must be 1-180 characters');
      if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(cleanKey)) throw new BadRequestException(`Translation key ${cleanKey} must use kebab-case with hyphens`);
      if (typeof value !== 'string') throw new BadRequestException(`Translation value for ${cleanKey} must be text`);
      normalized[cleanKey] = value;
    }
    if (!Object.keys(normalized).length) throw new BadRequestException('At least one translation key is required');
    return normalized;
  }

  private asEntries(value: Prisma.JsonValue): TranslationEntries {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, item]) => typeof item === 'string')) as TranslationEntries;
  }

  private toResponse(catalog: { locale: string; name: string; version: number; entries: Prisma.JsonValue; updatedAt: Date; publishedAt: Date | null }) {
    return { locale: catalog.locale, name: catalog.name, version: catalog.version, entries: this.asEntries(catalog.entries), updatedAt: catalog.updatedAt, publishedAt: catalog.publishedAt, fallback: false };
  }
}
