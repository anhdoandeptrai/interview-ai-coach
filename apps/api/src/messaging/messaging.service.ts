import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConversationType, NotificationType, RoleName } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { RealtimeService } from '../realtime/realtime.service';

@Injectable()
export class MessagingService {
  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService, private readonly audit: AuditService, private readonly realtime: RealtimeService) {}

  async list(userId: string) {
    return this.prisma.conversation.findMany({
      where: { participants: { some: { userId } } },
      orderBy: { updatedAt: 'desc' },
      include: {
        participants: { select: { userId: true, user: { select: { id: true, displayName: true } } } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, senderId: true, body: true, createdAt: true, readAt: true } },
        application: { select: { id: true, status: true, opportunity: { select: { id: true, title: true, organization: { select: { name: true } } } } } },
      },
    });
  }

  async create(userId: string, input: CreateConversationDto, roles: string[] = []) {
    if (!input.applicationId) {
      if (!input.participantId) throw new BadRequestException({ code: 'DIRECT_PARTICIPANT_REQUIRED', message: 'participantId is required for a direct conversation' });
      if (!roles.includes(RoleName.RECRUITER)) throw new ForbiddenException({ code: 'RECRUITER_ROLE_REQUIRED', message: 'Only recruiters can start direct talent conversations' });
      if (input.participantId === userId) throw new BadRequestException({ code: 'INVALID_DIRECT_PARTICIPANT', message: 'You cannot start a conversation with yourself' });
      const learner = await this.prisma.user.findFirst({ where: { id: input.participantId, roles: { some: { role: RoleName.LEARNER } } }, select: { id: true } });
      if (!learner) throw new NotFoundException({ code: 'LEARNER_NOT_FOUND', message: 'Learner not found' });
      const learnerSettings = await this.prisma.userSettings.findUnique({ where: { userId: learner.id }, select: { allowRecruiterMessages: true } });
      if (learnerSettings && !learnerSettings.allowRecruiterMessages) throw new ForbiddenException({ code: 'RECRUITER_MESSAGING_NOT_CONSENTED', message: 'This learner is not accepting recruiter messages' });
      const existing = await this.prisma.conversation.findFirst({ where: { type: ConversationType.DIRECT, participants: { some: { userId } }, AND: [{ participants: { some: { userId: learner.id } } }] }, include: { participants: { select: { userId: true, user: { select: { id: true, displayName: true } } } } } });
      if (existing) return existing;
      const conversation = await this.prisma.conversation.create({ data: { type: ConversationType.DIRECT, participants: { create: [{ userId }, { userId: learner.id }] } }, include: { participants: { select: { userId: true, user: { select: { id: true, displayName: true } } } } } });
      await this.audit.record({ actorId: userId, action: 'messaging.direct_conversation.created', target: conversation.id, result: 'SUCCESS', metadata: { participantId: learner.id } });
      for (const participant of conversation.participants) {
        this.realtime.publishForUser(participant.userId, 'conversation.created', { conversation });
      }
      return conversation;
    }
    const application = await this.prisma.opportunityApplication.findUnique({
      where: { id: input.applicationId },
      include: { opportunity: { include: { organization: { include: { members: { select: { userId: true } } } } } } },
    });
    if (!application) throw new NotFoundException({ code: 'APPLICATION_NOT_FOUND', message: 'Application not found' });
    const recruiterIds = application.opportunity.organization.members.map((member) => member.userId);
    if (userId !== application.learnerId && !recruiterIds.includes(userId)) throw new ForbiddenException({ code: 'CONVERSATION_ACCESS_DENIED', message: 'You cannot start this conversation' });
    if (userId !== application.learnerId) {
      const learnerSettings = await this.prisma.userSettings.findUnique({ where: { userId: application.learnerId }, select: { allowRecruiterMessages: true } });
      if (learnerSettings && !learnerSettings.allowRecruiterMessages) throw new ForbiddenException({ code: 'RECRUITER_MESSAGING_NOT_CONSENTED', message: 'This learner is not accepting recruiter messages' });
    }
    const participantIds = [...new Set([application.learnerId, ...recruiterIds])];
    const existing = await this.prisma.conversation.findUnique({ where: { applicationId: input.applicationId }, select: { id: true } });
    const conversation = await this.prisma.conversation.upsert({
      where: { applicationId: input.applicationId },
      update: {},
      create: { type: ConversationType.APPLICATION, applicationId: input.applicationId, participants: { create: participantIds.map((participantId) => ({ userId: participantId })) } },
      include: { participants: { select: { userId: true, user: { select: { id: true, displayName: true } } } } },
    });
    if (!existing) {
      for (const participant of conversation.participants) {
        this.realtime.publishForUser(participant.userId, 'conversation.created', { conversation });
      }
    }
    return conversation;
  }

  private async assertParticipant(userId: string, conversationId: string) {
    const participant = await this.prisma.conversationParticipant.findUnique({ where: { conversationId_userId: { conversationId, userId } } });
    if (!participant) throw new ForbiddenException({ code: 'CONVERSATION_ACCESS_DENIED', message: 'You are not a participant in this conversation' });
  }

  async messages(userId: string, conversationId: string, limit = 100, since?: string) {
    await this.assertParticipant(userId, conversationId);
    const after = since ? new Date(since) : null;
    return this.prisma.message.findMany({ where: { conversationId, ...(after && !Number.isNaN(after.getTime()) ? { createdAt: { gt: after } } : {}) }, orderBy: { createdAt: 'asc' }, take: Math.min(Math.max(limit, 1), 200), include: { sender: { select: { id: true, displayName: true } } } });
  }

  async send(userId: string, conversationId: string, input: SendMessageDto) {
    await this.assertParticipant(userId, conversationId);
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: { select: { userId: true } } },
    });
    if (!conversation) throw new NotFoundException({ code: 'CONVERSATION_NOT_FOUND', message: 'Conversation not found' });
    if (conversation.applicationId) {
      const application = await this.prisma.opportunityApplication.findUnique({ where: { id: conversation.applicationId }, select: { learnerId: true } });
      const learnerId = application?.learnerId;
      const learnerSettings = learnerId ? await this.prisma.userSettings.findUnique({ where: { userId: learnerId }, select: { allowRecruiterMessages: true } }) : null;
      if (learnerId && userId !== learnerId && learnerSettings && !learnerSettings.allowRecruiterMessages) throw new ForbiddenException({ code: 'RECRUITER_MESSAGING_NOT_CONSENTED', message: 'This learner is not accepting recruiter messages' });
    }
    const message = await this.prisma.message.create({ data: { conversationId, senderId: userId, body: input.body.trim() }, include: { sender: { select: { id: true, displayName: true } } } });
    await this.prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
    await this.notifications.createMany(conversation.participants.filter((participant) => participant.userId !== userId).map((participant) => ({
      userId: participant.userId,
      type: NotificationType.MESSAGE,
      title: 'New message',
      body: input.body.trim().slice(0, 160),
      data: { conversationId, messageId: message.id },
    })));
    await this.audit.record({ actorId: userId, action: 'messaging.message.sent', target: conversationId, result: 'SUCCESS', metadata: { messageId: message.id } });
    for (const participant of conversation.participants) {
      this.realtime.publishForUser(participant.userId, 'message.created', { conversationId, message });
    }
    return message;
  }

  async markRead(userId: string, conversationId: string) {
    await this.assertParticipant(userId, conversationId);
    const now = new Date();
    const [, participant] = await this.prisma.$transaction([
      this.prisma.conversationParticipant.updateMany({
        where: { conversationId, userId },
        data: { lastReadAt: now },
      }),
      // A message is seen when another participant opens the conversation.
      // This keeps the read receipt authoritative on the BE instead of
      // fabricating it in either client.
      this.prisma.conversationParticipant.findUnique({
        where: { conversationId_userId: { conversationId, userId } },
      }),
      this.prisma.message.updateMany({
        where: { conversationId, senderId: { not: userId }, readAt: null },
        data: { readAt: now },
      }),
    ]);
    const participants = await this.prisma.conversationParticipant.findMany({
      where: { conversationId },
      select: { userId: true },
    });
    for (const recipient of participants) {
      this.realtime.publishForUser(recipient.userId, 'conversation.read', {
        conversationId,
        userId,
        lastReadAt: participant?.lastReadAt ?? now,
      });
    }
    return participant;
  }
}
