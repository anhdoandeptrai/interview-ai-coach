import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { PracticeService } from '../practice/practice.service';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly practice: PracticeService) {}

  async updateProfile(userId: string, input: UpdateProfileDto) {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { displayName: input.displayName?.trim(), phone: input.phone, bio: input.bio?.trim() }, include: { roles: true } });
    return this.toProfile(user);
  }

  async getSettings(userId: string) {
    return this.prisma.userSettings.upsert({ where: { userId }, update: {}, create: { userId } });
  }

  async updateSettings(userId: string, input: UpdateSettingsDto) {
    const { researchDataConsent, geminiTextConsent, facialScoringConsent, ...settingsInput } = input;
    const consentPatch = {
      ...(researchDataConsent === undefined ? {} : {
      researchDataConsent,
      researchConsentVersion: researchDataConsent ? 'research-consent.v1' : null,
      researchConsentedAt: researchDataConsent ? new Date() : null,
      }),
      ...(geminiTextConsent === undefined ? {} : {
        geminiTextConsent,
        geminiTextConsentVersion: geminiTextConsent ? 'external-text-ai.v1' : null,
        geminiTextConsentedAt: geminiTextConsent ? new Date() : null,
      }),
      ...(facialScoringConsent === undefined ? {} : {
        facialScoringConsent,
        facialScoringConsentVersion: facialScoringConsent ? 'facial-scoring-consent.v2' : null,
        facialScoringConsentedAt: facialScoringConsent ? new Date() : null,
      }),
    };
    const settings = await this.prisma.userSettings.upsert({
      where: { userId },
      update: { ...settingsInput, ...consentPatch },
      create: { userId, ...settingsInput, researchDataConsent: researchDataConsent ?? false, geminiTextConsent: geminiTextConsent ?? false, facialScoringConsent: facialScoringConsent ?? false, ...consentPatch },
    });
    if (researchDataConsent !== undefined) {
      await this.audit.record({ actorId: userId, action: researchDataConsent ? 'profile.research_consent.granted' : 'profile.research_consent.revoked', result: 'SUCCESS', metadata: { consentVersion: researchDataConsent ? 'research-consent.v1' : null } });
    }
    if (geminiTextConsent !== undefined) {
      await this.audit.record({ actorId: userId, action: geminiTextConsent ? 'profile.gemini_text_consent.granted' : 'profile.gemini_text_consent.revoked', result: 'SUCCESS', metadata: { consentVersion: geminiTextConsent ? 'external-text-ai.v1' : null } });
    }
    if (facialScoringConsent !== undefined) {
      await this.audit.record({ actorId: userId, action: facialScoringConsent ? 'profile.facial_scoring_consent.granted' : 'profile.facial_scoring_consent.revoked', result: 'SUCCESS', metadata: { consentVersion: facialScoringConsent ? 'facial-scoring-consent.v2' : null } });
      await this.practice.syncFacialScoringConsent(userId, facialScoringConsent);
    }
    return settings;
  }

  private toProfile(user: { id: string; email: string; displayName: string; phone: string | null; bio: string | null; avatarObjectKey: string | null; emailVerifiedAt: Date | null; roles: { role: string }[] }) {
    if (!user) throw new NotFoundException('User not found');
    return { id: user.id, email: user.email, displayName: user.displayName, phone: user.phone, bio: user.bio, avatarObjectKey: user.avatarObjectKey, emailVerified: Boolean(user.emailVerifiedAt), roles: user.roles.map((role) => role.role) };
  }
}
