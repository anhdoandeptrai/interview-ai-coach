import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitFor<T>(read: () => Promise<T>, ready: (value: T) => boolean, label: string) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const value = await read();
    if (ready(value)) return value;
    await wait(500);
  }
  throw new Error(`${label} did not become ready within 30 seconds`);
}

describe('Recruiter opportunities', () => {
  let app: INestApplication;
  const suffix = Date.now();
  const recruiter = { email: `recruiter-${suffix}@example.local`, password: 'recruiter-password-123', displayName: 'Recruiter Smoke' };
  const learner = { email: `candidate-${suffix}@example.local`, password: 'learner-password-123', displayName: 'Learner Smoke' };
  let recruiterToken = '';
  let learnerToken = '';
  let opportunityId = '';
  let customOpportunityId = '';
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => app.close());

  it('registers roles, publishes an opportunity and accepts one learner application', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({ ...recruiter, role: 'RECRUITER' }).expect(201);
    recruiterToken = (await request(app.getHttpServer()).post('/api/v1/auth/login').send(recruiter).expect(201)).body.accessToken;

    const organization = await request(app.getHttpServer())
      .post('/api/v1/recruiter/organizations')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ name: `Opportunity Smoke ${suffix}`, description: 'Recruiter E2E organization' })
      .expect(201);

    const opportunity = await request(app.getHttpServer())
      .post('/api/v1/recruiter/opportunities')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        organizationId: organization.body.id,
        title: 'Frontend Intern',
        description: 'Practice-backed opportunity',
        location: 'Ho Chi Minh City',
        workplace: 'HYBRID',
        requiredSkills: ['TypeScript', 'Communication'],
      })
      .expect(201);
    opportunityId = opportunity.body.id;
    expect(opportunity.body.status).toBe('DRAFT');
    expect(opportunity.body).toMatchObject({ requiredWeight: 70, preferredWeight: 20, contextWeight: 10, matchThreshold: 60 });

    await request(app.getHttpServer()).patch(`/api/v1/recruiter/opportunities/${opportunityId}/publish`).set('Authorization', `Bearer ${recruiterToken}`).expect(403).expect((response) => expect(response.body.code).toBe('ORGANIZATION_NOT_VERIFIED'));
    const adminToken = (await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'devadmin@gmail.com', password: '123456' }).expect(201)).body.accessToken;
    await request(app.getHttpServer()).patch(`/api/v1/admin/analytics/organizations/${organization.body.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'VERIFIED' }).expect(200);
    await request(app.getHttpServer()).patch(`/api/v1/recruiter/opportunities/${opportunityId}/publish`).set('Authorization', `Bearer ${recruiterToken}`).expect(200);

    const customOpportunity = await request(app.getHttpServer())
      .post('/api/v1/recruiter/opportunities')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({
        organizationId: organization.body.id,
        title: 'Presentation Intern',
        description: 'A role with a transparent custom compatibility rubric',
        requiredSkills: ['TypeScript'],
        preferredSkills: ['React'],
        requiredWeight: 60,
        preferredWeight: 25,
        contextWeight: 15,
        matchThreshold: 65,
      })
      .expect(201);
    customOpportunityId = customOpportunity.body.id;
    expect(customOpportunity.body).toMatchObject({ requiredWeight: 60, preferredWeight: 25, contextWeight: 15, matchThreshold: 65 });
    const updatedDraft = await request(app.getHttpServer())
      .patch(`/api/v1/recruiter/opportunities/${customOpportunityId}`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ title: 'Presentation Intern · Updated', requiredWeight: 55, preferredWeight: 30, contextWeight: 15, matchThreshold: 70 })
      .expect(200);
    expect(updatedDraft.body).toMatchObject({ title: 'Presentation Intern · Updated', requiredWeight: 55, preferredWeight: 30, contextWeight: 15, matchThreshold: 70 });
    await request(app.getHttpServer()).patch(`/api/v1/recruiter/opportunities/${customOpportunityId}/publish`).set('Authorization', `Bearer ${recruiterToken}`).expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/recruiter/opportunities/${customOpportunityId}`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ requiredWeight: 60, preferredWeight: 25, contextWeight: 15, matchThreshold: 65 })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/recruiter/opportunities')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ organizationId: organization.body.id, title: 'Invalid rubric', description: 'This should be rejected because the weights do not total one hundred', requiredWeight: 70, preferredWeight: 20, contextWeight: 20 })
      .expect(400)
      .expect((response) => expect(response.body.code).toBe('INVALID_SCORING_WEIGHTS'));

    await request(app.getHttpServer()).post('/api/v1/auth/register').send(learner).expect(201);
    learnerToken = (await request(app.getHttpServer()).post('/api/v1/auth/login').send(learner).expect(201)).body.accessToken;

    const learnerProfile = await request(app.getHttpServer()).get('/api/v1/me').set('Authorization', `Bearer ${learnerToken}`).expect(200);
    const publicProfile = await request(app.getHttpServer()).get(`/api/v1/leaderboard/${learnerProfile.body.id}`).expect(200);
    expect(publicProfile.body.email).toBe(learner.email);
    await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${learnerToken}`).send({ publicEmail: false }).expect(200);
    await request(app.getHttpServer()).get(`/api/v1/leaderboard/${learnerProfile.body.id}`).expect(200).expect((response) => expect(response.body.email).toBeNull());
    await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${learnerToken}`).send({ publicEmail: true }).expect(200);
    const researchConsent = await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${learnerToken}`).send({ researchDataConsent: true }).expect(200);
    expect(researchConsent.body.researchDataConsent).toBe(true);
    expect(researchConsent.body.researchConsentVersion).toBe('research-consent.v1');
    const aiConsent = await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${learnerToken}`).send({ geminiTextConsent: true }).expect(200);
    expect(aiConsent.body.geminiTextConsentVersion).toBe('external-text-ai.v1');
    const cv = await prisma.document.create({
      data: {
        ownerId: learnerProfile.body.id,
        kind: 'CV',
        objectKey: `e2e/${suffix}/candidate.pdf`,
        filename: 'candidate.pdf',
        mime: 'application/pdf',
        size: 2048,
        extractionStatus: 'READY',
        extractedText: 'Frontend intern with TypeScript, Communication, React and testing experience.',
      },
    });
    const publicProfileWithCv = await request(app.getHttpServer()).get(`/api/v1/leaderboard/${learnerProfile.body.id}`).expect(200);
    expect(publicProfileWithCv.body.cv.filename).toBe('candidate.pdf');
    const match = await request(app.getHttpServer())
      .post(`/api/v1/opportunities/${opportunityId}/match-cv`)
      .set('Authorization', `Bearer ${learnerToken}`)
      .send({ documentId: cv.id })
      .expect(201);
    expect(match.body.status).toBe('QUEUED');
    const completedMatch = await waitFor(
      async () => (await request(app.getHttpServer()).get(`/api/v1/opportunities/${opportunityId}/match-cv/${match.body.assessmentId}`).set('Authorization', `Bearer ${learnerToken}`).expect(200)).body,
      (value) => value.status === 'SUCCEEDED' || value.status === 'FAILED',
      'CV evidence assessment',
    );
    expect(completedMatch.status).toBe('SUCCEEDED');
    expect(completedMatch.eligibleForInterview).toBe(true);
    expect(completedMatch.score).toBeGreaterThanOrEqual(60);
    expect(completedMatch.scoreBreakdown.weights).toMatchObject({ requiredSkills: 70, preferredSkills: 20, roleContext: 10 });
    expect(completedMatch.evidence.required).toEqual(expect.arrayContaining([
      expect.objectContaining({ skill: 'TypeScript', excerpt: expect.stringContaining('TypeScript') }),
    ]));
    const cachedMatch = await request(app.getHttpServer()).post(`/api/v1/opportunities/${opportunityId}/match-cv`).set('Authorization', `Bearer ${learnerToken}`).send({ documentId: cv.id }).expect(201);
    expect(cachedMatch.body.assessmentId).toBe(match.body.assessmentId);
    expect(cachedMatch.body.status).toBe('SUCCEEDED');

    const customMatch = await request(app.getHttpServer())
      .post(`/api/v1/opportunities/${customOpportunityId}/match-cv`)
      .set('Authorization', `Bearer ${learnerToken}`)
      .send({ documentId: cv.id })
      .expect(201);
    const completedCustomMatch = await waitFor(
      async () => (await request(app.getHttpServer()).get(`/api/v1/opportunities/${customOpportunityId}/match-cv/${customMatch.body.assessmentId}`).set('Authorization', `Bearer ${learnerToken}`).expect(200)).body,
      (value) => value.status === 'SUCCEEDED' || value.status === 'FAILED',
      'custom CV evidence assessment',
    );
    expect(completedCustomMatch).toMatchObject({ threshold: 65, eligibleForInterview: true, scoreBreakdown: { weights: { requiredSkills: 60, preferredSkills: 25, roleContext: 15 } } });

    const publicList = await request(app.getHttpServer()).get('/api/v1/opportunities').set('Authorization', `Bearer ${learnerToken}`).expect(200);
    expect(publicList.body.some((item: { id: string }) => item.id === opportunityId)).toBe(true);

    const application = await request(app.getHttpServer())
      .post(`/api/v1/opportunities/${opportunityId}/apply`)
      .set('Authorization', `Bearer ${learnerToken}`)
      .expect(201);
    expect(application.body.status).toBe('APPLIED');
    const learnerApplications = await request(app.getHttpServer())
      .get('/api/v1/opportunities/applications/mine')
      .set('Authorization', `Bearer ${learnerToken}`)
      .expect(200);
    expect(learnerApplications.body).toHaveLength(1);
    expect(learnerApplications.body[0].opportunity.title).toBe('Frontend Intern');

    const evidenceQuestionSet = await prisma.questionSet.create({
      data: {
        ownerId: learnerProfile.body.id,
        title: 'Frontend interview evidence',
        mode: 'INTERVIEW',
        durationSeconds: 900,
        status: 'PUBLISHED',
        sessions: {
          create: {
            ownerId: learnerProfile.body.id,
            status: 'COMPLETED',
            completedAt: new Date(),
            evaluation: {
              create: {
                ownerId: learnerProfile.body.id,
                status: 'SUCCEEDED',
                score: 88,
                feedback: { summary: 'Clear and structured response.', strengths: ['Strong communication'], improvements: ['Add measurable impact', 'Cải thiện biên độ biểu cảm quan sát được: nét mặt đa dạng hơn.'] },
                completedAt: new Date(),
              },
            },
          },
        },
      },
      include: { sessions: true },
    });
    expect(evidenceQuestionSet.sessions).toHaveLength(1);

    const applications = await request(app.getHttpServer())
      .get(`/api/v1/recruiter/opportunities/${opportunityId}/applications`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .expect(200);
    expect(applications.body).toHaveLength(1);
    expect(applications.body[0].rank).toBe(1);
    expect(applications.body[0].learner.displayName).toBe(learner.displayName);
    expect(applications.body[0].practiceSummary.averageScore).toBe(88);
    expect(applications.body[0].practiceEvidence).toHaveLength(1);
    expect(applications.body[0].practiceEvidence[0]).toMatchObject({ mode: 'INTERVIEW', score: 88, evaluationStatus: 'SUCCEEDED', feedback: { summary: 'Clear and structured response.' } });
    expect(applications.body[0].practiceEvidence[0].feedback.improvements).toEqual(['Add measurable impact']);
    expect(applications.body[0].cv.filename).toBe('candidate.pdf');
    expect(applications.body[0].matchingSkills).toEqual(expect.arrayContaining(['TypeScript', 'Communication']));
    expect(applications.body[0].compatibilityScore).toBeGreaterThanOrEqual(70);
    expect(applications.body[0].scoreBreakdown).toMatchObject({ requiredSkills: 70, preferredSkills: 0 });
    expect(applications.body[0].scoreBreakdown.requiredSkills + applications.body[0].scoreBreakdown.preferredSkills + applications.body[0].scoreBreakdown.roleContext).toBe(applications.body[0].compatibilityScore);

    await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${learnerToken}`).send({ allowRecruiterMessages: false }).expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ participantId: learnerProfile.body.id })
      .expect(403)
      .expect((response) => expect(response.body.code).toBe('RECRUITER_MESSAGING_NOT_CONSENTED'));
    await request(app.getHttpServer())
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ applicationId: application.body.id })
      .expect(403)
      .expect((response) => expect(response.body.code).toBe('RECRUITER_MESSAGING_NOT_CONSENTED'));
    await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${learnerToken}`).send({ allowRecruiterMessages: true }).expect(200);

    const directConversation = await request(app.getHttpServer())
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ participantId: learnerProfile.body.id })
      .expect(201);
    expect(directConversation.body.type).toBe('DIRECT');
    expect(directConversation.body.participants.some((participant: { userId: string }) => participant.userId === learnerProfile.body.id)).toBe(true);

    const conversation = await request(app.getHttpServer())
      .post('/api/v1/conversations')
      .set('Authorization', `Bearer ${learnerToken}`)
      .send({ applicationId: application.body.id })
      .expect(201);
    expect(conversation.body.type).toBe('APPLICATION');
    const message = await request(app.getHttpServer())
      .post(`/api/v1/conversations/${conversation.body.id}/messages`)
      .set('Authorization', `Bearer ${learnerToken}`)
      .send({ body: 'I am available for an interview this week.' })
      .expect(201);
    expect(message.body.body).toContain('available');
    await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${learnerToken}`).send({ allowRecruiterMessages: false }).expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/conversations/${conversation.body.id}/messages`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ body: 'This should require consent.' })
      .expect(403);
    await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${learnerToken}`).send({ allowRecruiterMessages: true }).expect(200);
    const recruiterNotifications = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${recruiterToken}`)
      .expect(200);
    expect(recruiterNotifications.body.items.some((item: { type: string }) => item.type === 'MESSAGE')).toBe(true);
    await request(app.getHttpServer())
      .get(`/api/v1/conversations/${conversation.body.id}/messages`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .expect(200)
      .expect((response) => expect(response.body).toHaveLength(1));
    const recruiterInbox = await request(app.getHttpServer()).get('/api/v1/conversations').set('Authorization', `Bearer ${recruiterToken}`).expect(200);
    expect(recruiterInbox.body.some((item: { id: string }) => item.id === conversation.body.id)).toBe(true);
    await request(app.getHttpServer()).patch(`/api/v1/conversations/${conversation.body.id}/read`).set('Authorization', `Bearer ${recruiterToken}`).expect(200);

    const status = await request(app.getHttpServer())
      .patch(`/api/v1/recruiter/applications/${application.body.id}/status`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .send({ status: 'SHORTLISTED' })
      .expect(200);
    expect(status.body.status).toBe('SHORTLISTED');
    const invitation = await request(app.getHttpServer())
      .post(`/api/v1/recruiter/applications/${application.body.id}/invite`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .expect(201);
    expect(invitation.body.status).toBe('SHORTLISTED');
    const learnerNotifications = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${learnerToken}`)
      .expect(200);
    expect(learnerNotifications.body.items.some((item: { type: string }) => item.type === 'APPLICATION_STATUS')).toBe(true);
    expect(learnerNotifications.body.items.some((item: { type: string; data?: { action?: string } }) => item.type === 'PRACTICE_READY' && item.data?.action === 'INTERVIEW_INVITE')).toBe(true);

    const audit = await request(app.getHttpServer()).get('/api/v1/admin/audit?limit=100').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(audit.body.some((item: { action: string }) => item.action === 'recruiter.application.status_updated')).toBe(true);
    expect(audit.body.some((item: { action: string }) => item.action === 'recruiter.application.interview_invited')).toBe(true);
    expect(audit.body.some((item: { action: string }) => item.action === 'profile.research_consent.granted')).toBe(true);
    const auditExport = await request(app.getHttpServer()).get('/api/v1/admin/audit/export?limit=200').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(auditExport.headers['content-type']).toContain('text/csv');
    expect(auditExport.headers['content-disposition']).toContain('interview-ai-audit.csv');
    expect(auditExport.text).toContain('createdAt,action,actorEmail');
    expect(auditExport.text).toContain('recruiter.application.status_updated');
    const learnerExport = await request(app.getHttpServer()).get('/api/v1/admin/analytics/learners/export?limit=100').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(learnerExport.headers['content-type']).toContain('text/csv');
    expect(learnerExport.headers['content-disposition']).toContain('interview-ai-learners.csv');
    expect(learnerExport.text).toContain('displayName,email,createdAt');
    expect(learnerExport.text).toContain(learner.email);
    const datasetExport = await request(app.getHttpServer()).get('/api/v1/admin/analytics/ai-dataset/export?limit=5000').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(datasetExport.headers['content-type']).toContain('application/x-ndjson');
    expect(datasetExport.headers['content-disposition']).toContain('interview-ai-research-v1.ndjson');
    expect(datasetExport.text).toContain('"datasetVersion":"research.v1"');

    await request(app.getHttpServer())
      .post(`/api/v1/opportunities/${opportunityId}/apply`)
      .set('Authorization', `Bearer ${learnerToken}`)
      .expect(409);

    const closed = await request(app.getHttpServer())
      .patch(`/api/v1/recruiter/opportunities/${customOpportunityId}/close`)
      .set('Authorization', `Bearer ${recruiterToken}`)
      .expect(200);
    expect(closed.body.status).toBe('CLOSED');
    await request(app.getHttpServer()).post(`/api/v1/opportunities/${customOpportunityId}/apply`).set('Authorization', `Bearer ${learnerToken}`).expect(404);
    const lifecycleAudit = await request(app.getHttpServer()).get('/api/v1/admin/audit?limit=200').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(lifecycleAudit.body.some((item: { action: string }) => item.action === 'recruiter.opportunity.updated')).toBe(true);
    expect(lifecycleAudit.body.some((item: { action: string }) => item.action === 'recruiter.opportunity.closed')).toBe(true);
  });
});
