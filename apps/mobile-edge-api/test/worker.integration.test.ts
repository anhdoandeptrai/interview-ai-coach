import { applyD1Migrations, createExecutionContext, createMessageBatch, getQueueResult } from 'cloudflare:test';
import { SELF, env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import { processJob } from '../src/jobs';
import worker from '../src/index';

type TestEnv = typeof env & { TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1] };
const testEnv = env as TestEnv;
const apiUrl = 'https://interview.test/api/v1';

beforeEach(async () => {
  await applyD1Migrations(testEnv.DB, testEnv.TEST_MIGRATIONS);
});

describe('Cloudflare Worker API integration', () => {
  it('serves health and requires authentication for learner data', async () => {
    const health = await SELF.fetch('https://interview.test/health');
    expect(health.status).toBe(200);
    expect(await health.json()).toMatchObject({ status: 'ok', service: 'interview-mobile-edge-api' });

    const profile = await request('/me');
    expect(profile.status).toBe(401);
    expect(await profile.json()).toMatchObject({ message: 'Unauthorized' });
  });

  it('registers, rotates and revokes one session family without signing out other devices', async () => {
    const credential = credentials();
    const registered = await request('/auth/register', 'POST', {
      email: 'learner@example.test', displayName: 'Test Learner', ...credential,
    });
    expect(registered.status).toBe(201);
    expect(await registered.json()).toMatchObject({ roles: ['LEARNER'], email: 'learner@example.test' });

    const { session } = await login('learner@example.test', credential.verifier);
    const otherDevice = (await login('learner@example.test', credential.verifier)).session;
    const me = await request('/me', 'GET', undefined, session.accessToken);
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ email: 'learner@example.test', displayName: 'Test Learner' });

    const refreshed = await request('/auth/refresh', 'POST', { refreshToken: session.refreshToken });
    expect(refreshed.status).toBe(200);
    const nextSession = await refreshed.json() as { accessToken: string; refreshToken: string };
    expect(nextSession.accessToken).not.toBe(session.accessToken);
    expect((await request('/auth/refresh', 'POST', { refreshToken: session.refreshToken })).status).toBe(401);

    const loggedOut = await request('/auth/logout', 'POST', { refreshToken: nextSession.refreshToken });
    expect(loggedOut.status).toBe(200);
    expect((await request('/auth/refresh', 'POST', { refreshToken: nextSession.refreshToken })).status).toBe(401);
    expect((await request('/me', 'GET', undefined, session.accessToken)).status).toBe(401);
    expect((await request('/me', 'GET', undefined, nextSession.accessToken)).status).toBe(401);
    expect((await request('/me', 'GET', undefined, otherDevice.accessToken)).status).toBe(200);
    expect((await request('/auth/logout', 'POST', { refreshToken: nextSession.refreshToken })).status).toBe(200);
  });

  it('rejects invalid role escalation and preserves privacy consent versions', async () => {
    const invalidRole = await request('/auth/register', 'POST', {
      email: 'admin@example.test', displayName: 'Fake Admin', role: 'UNIVERSITY_ADMIN', ...credentials(),
    });
    expect(invalidRole.status).toBe(400);

    const credential = credentials();
    const registered = await request('/auth/register', 'POST', {
      email: 'consent@example.test', displayName: 'Consent Learner', ...credential,
    });
    expect(registered.status).toBe(201);
    const { session } = await login('consent@example.test', credential.verifier);

    const saved = await request('/me/settings', 'PATCH', {
      researchDataConsent: true,
      geminiTextConsent: true,
      facialScoringConsent: true,
    }, session.accessToken);
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({
      researchDataConsent: true,
      researchConsentVersion: 'research.v1',
      geminiTextConsent: true,
      geminiTextConsentVersion: 'external-text-ai.v1',
      facialScoringConsent: true,
      facialScoringConsentVersion: 'facial-scoring-consent.v2',
    });

    const revoked = await request('/me/settings', 'PATCH', { facialScoringConsent: false }, session.accessToken);
    expect(await revoked.json()).toMatchObject({ facialScoringConsent: false, facialScoringConsentVersion: null });
  });

  it('uploads a PDF through the signed KV URL and prevents cross-account document access', async () => {
    const credential = credentials();
    await request('/auth/register', 'POST', { email: 'owner@example.test', displayName: 'Owner Learner', ...credential });
    const { session } = await login('owner@example.test', credential.verifier);
    const upload = await request('/documents/upload-url', 'POST', {
      filename: 'resume.pdf', mime: 'application/pdf', size: 12, kind: 'CV',
    }, session.accessToken);
    expect(upload.status).toBe(201);
    const uploadBody = await upload.json() as { documentId: string; uploadUrl: string };

    const put = await SELF.fetch(uploadBody.uploadUrl, {
      method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: new Uint8Array(12).fill(37),
    });
    expect(put.status).toBe(200);

    const completed = await request(`/documents/${uploadBody.documentId}/complete`, 'POST', {
      extractedText: 'Flutter and TypeScript project experience with measurable impact.',
    }, session.accessToken);
    expect(completed.status).toBe(200);
    expect(await completed.json()).toMatchObject({ id: uploadBody.documentId, extractionStatus: 'READY' });

    const otherCredential = credentials();
    await request('/auth/register', 'POST', { email: 'other@example.test', displayName: 'Other Learner', ...otherCredential });
    const { session: other } = await login('other@example.test', otherCredential.verifier);
    expect((await request(`/documents/${uploadBody.documentId}`, 'GET', undefined, other.accessToken)).status).toBe(404);
  });

  it('deletes an owned document and its PDF while keeping other accounts safe', async () => {
    const ownerCredential = credentials();
    await request('/auth/register', 'POST', {
      email: 'delete-owner@example.test', displayName: 'Owner Learner', ...ownerCredential,
    });
    const { session: owner } = await login('delete-owner@example.test', ownerCredential.verifier);
    const { documentId } = await uploadReadyDocument(owner.accessToken);
    const stored = await testEnv.DB.prepare('SELECT object_key FROM documents WHERE id = ?')
      .bind(documentId)
      .first<{ object_key: string }>();
    expect(stored).not.toBeNull();
    expect(await testEnv.FILES.get(stored!.object_key, 'arrayBuffer')).not.toBeNull();

    const otherCredential = credentials();
    await request('/auth/register', 'POST', {
      email: 'delete-other@example.test', displayName: 'Other Learner', ...otherCredential,
    });
    const { session: other } = await login('delete-other@example.test', otherCredential.verifier);
    expect((await request(`/documents/${documentId}`, 'DELETE', undefined, other.accessToken)).status).toBe(404);
    expect(await testEnv.FILES.get(stored!.object_key, 'arrayBuffer')).not.toBeNull();

    const deleted = await request(`/documents/${documentId}`, 'DELETE', undefined, owner.accessToken);
    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toMatchObject({ id: documentId, deleted: true });
    expect(await testEnv.DB.prepare('SELECT id FROM documents WHERE id = ?').bind(documentId).first()).toBeNull();
    expect(await testEnv.DB.prepare('SELECT id FROM upload_tokens WHERE id = ?').bind(documentId).first()).toBeNull();
    expect(await testEnv.FILES.get(stored!.object_key, 'arrayBuffer')).toBeNull();
    expect((await request(`/documents/${documentId}`, 'GET', undefined, owner.accessToken)).status).toBe(404);
  });

  it('generates questions locally, saves an idempotent answer, evaluates and chats without Gemini', async () => {
    const credential = credentials();
    await request('/auth/register', 'POST', { email: 'practice@example.test', displayName: 'Practice Learner', ...credential });
    const { session } = await login('practice@example.test', credential.verifier);
    const { documentId } = await uploadReadyDocument(session.accessToken);

    const generated = await request('/question-sets/generate', 'POST', {
      documentId, title: 'Flutter interview', questionCount: 2, language: 'en',
    }, session.accessToken);
    expect(generated.status).toBe(202);
    const set = await generated.json() as { id: string; status: string };
    await processJob(testEnv, { type: 'generate_questions', ownerId: (await currentUserId('practice@example.test')), questionSetId: set.id, questionCount: 2 });
    const ready = await request(`/question-sets/${set.id}`, 'GET', undefined, session.accessToken);
    const readySet = await ready.json() as { status: string; questions: Array<{ id: string }> };
    expect(readySet.status).toBe('READY');
    expect(readySet.questions).toHaveLength(2);

    await request(`/question-sets/${set.id}/publish`, 'POST', {}, session.accessToken);
    const created = await request('/practice/sessions', 'POST', { questionSetId: set.id }, session.accessToken);
    expect(created.status).toBe(201);
    const practice = await created.json() as { id: string };
    const ownerId = await currentUserId('practice@example.test');
    const answerPath = `/practice/sessions/${practice.id}/answers/${readySet.questions[0]!.id}`;
    const savedAnswer = await request(answerPath, 'PUT', {
      response: 'I led a Flutter migration. We reduced startup time by 35% and measured the result.',
      revision: 1, idempotencyKey: 'answer-save-1',
    }, session.accessToken);
    expect(savedAnswer.status).toBe(200);
    const savedPayload = await savedAnswer.json() as {
      answer: { questionId: string; response: string; answeredAt: string };
      session: { currentQuestionOrder: number };
    };
    expect(savedPayload.answer).toMatchObject({
      questionId: readySet.questions[0]!.id,
      response: 'I led a Flutter migration. We reduced startup time by 35% and measured the result.',
    });
    expect(Date.parse(savedPayload.answer.answeredAt)).not.toBeNaN();
    expect(savedPayload.session.currentQuestionOrder).toBe(1);
    const repeated = await request(answerPath, 'PUT', {
      response: 'duplicate mutation should not overwrite', idempotencyKey: 'answer-save-1',
    }, session.accessToken);
    expect(await repeated.json()).toMatchObject({
      answer: {
        questionId: readySet.questions[0]!.id,
        response: 'I led a Flutter migration. We reduced startup time by 35% and measured the result.',
        revision: 1,
      },
      session: { currentQuestionOrder: 1 },
    });

    await request(`/practice/sessions/${practice.id}/complete`, 'POST', {}, session.accessToken);
    await request(`/practice/sessions/${practice.id}/evaluate`, 'POST', {}, session.accessToken);
    await processJob(testEnv, { type: 'evaluate_practice', ownerId, sessionId: practice.id });
    const evaluated = await request(`/practice/sessions/${practice.id}`, 'GET', undefined, session.accessToken);
    const result = await evaluated.json() as { evaluation: { status: string; score: number } };
    expect(result.evaluation.status).toBe('SUCCEEDED');
    expect(result.evaluation.score).toBeGreaterThanOrEqual(0);
    expect(result.evaluation.score).toBeLessThanOrEqual(100);

    const chat = await request(`/practice/sessions/${practice.id}/chat/messages`, 'POST', {
      message: 'What was my score?', idempotencyKey: 'practice-chat-1',
    }, session.accessToken);
    expect(chat.status).toBe(200);
    expect(await chat.json()).toMatchObject({ messages: expect.arrayContaining([
      expect.objectContaining({ role: 'ASSISTANT' }),
    ]) });
  });

  it('discards saved answers when an active practice session is canceled', async () => {
    const credential = credentials();
    await request('/auth/register', 'POST', {
      email: 'cancel-practice@example.test', displayName: 'Practice Learner', ...credential,
    });
    const { session } = await login('cancel-practice@example.test', credential.verifier);
    const { documentId } = await uploadReadyDocument(session.accessToken);
    const generated = await request('/question-sets/generate', 'POST', {
      documentId, title: 'Practice to cancel', questionCount: 1, language: 'vi',
    }, session.accessToken);
    const set = await generated.json() as { id: string };
    await processJob(testEnv, {
      type: 'generate_questions',
      ownerId: await currentUserId('cancel-practice@example.test'),
      questionSetId: set.id,
      questionCount: 1,
    });
    const ready = await request(`/question-sets/${set.id}`, 'GET', undefined, session.accessToken);
    const readySet = await ready.json() as { questions: Array<{ id: string }> };
    await request(`/question-sets/${set.id}/publish`, 'POST', {}, session.accessToken);
    const created = await request('/practice/sessions', 'POST', { questionSetId: set.id }, session.accessToken);
    const practice = await created.json() as { id: string };
    await request(`/practice/sessions/${practice.id}/answers/${readySet.questions[0]!.id}`, 'PUT', {
      response: 'This answer is removed when I leave the session.',
      revision: 1,
      idempotencyKey: 'cancel-practice-answer',
    }, session.accessToken);

    const canceled = await request(`/practice/sessions/${practice.id}/cancel`, 'POST', {}, session.accessToken);
    expect(canceled.status).toBe(200);
    expect(await canceled.json()).toMatchObject({ status: 'CANCELLED', answers: [] });
    expect(await testEnv.DB.prepare('SELECT id FROM session_answers WHERE session_id = ?')
      .bind(practice.id)
      .first()).toBeNull();
  });

  it('returns public locale catalogs and rejects malformed realtime cursors', async () => {
    const catalog = await request('/i18n/catalog?locale=vi');
    expect(catalog.status).toBe(200);
    expect((await catalog.json() as { entries: Record<string, string> }).entries).toBeTruthy();

    const credential = credentials();
    await request('/auth/register', 'POST', { email: 'events@example.test', displayName: 'Event Learner', ...credential });
    const { session } = await login('events@example.test', credential.verifier);
    const malformed = await request('/realtime/poll?after=-4', 'GET', undefined, session.accessToken);
    expect(malformed.status).toBe(400);
  });

  it('enforces portal roles and carries organization verification through hiring and messaging', async () => {
    const recruiterCredentials = credentials();
    const registeredRecruiter = await request('/auth/register', 'POST', {
      email: 'recruiter@example.test', displayName: 'Recruiter User', role: 'RECRUITER', ...recruiterCredentials,
    });
    expect(registeredRecruiter.status).toBe(201);
    expect(await registeredRecruiter.json()).toMatchObject({ status: 'PENDING', roles: ['RECRUITER'] });
    expect((await loginResponse('recruiter@example.test', recruiterCredentials.verifier)).status).toBe(403);

    const adminCredentials = credentials();
    const bootstrap = await SELF.fetch(`${apiUrl}/auth/bootstrap-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Bootstrap-Token': 'test-only-bootstrap-token' },
      body: JSON.stringify({ email: 'admin@example.test', displayName: 'Admin User', ...adminCredentials }),
    });
    expect(bootstrap.status).toBe(201);
    const { session: admin } = await login('admin@example.test', adminCredentials.verifier);

    const learnerCredentials = credentials();
    expect((await request('/auth/register', 'POST', {
      email: 'candidate@example.test', displayName: 'Candidate User', ...learnerCredentials,
    })).status).toBe(201);
    const { session: learner } = await login('candidate@example.test', learnerCredentials.verifier);
    expect((await request('/admin/analytics/overview', 'GET', undefined, learner.accessToken)).status).toBe(403);
    expect((await request('/admin/recruiters', 'GET', undefined, learner.accessToken)).status).toBe(403);
    expect((await request('/recruiter/organizations', 'GET', undefined, learner.accessToken)).status).toBe(403);

    const pendingRecruiters = await request('/admin/recruiters?status=PENDING', 'GET', undefined, admin.accessToken);
    expect(await pendingRecruiters.json()).toEqual(expect.arrayContaining([
      expect.objectContaining({ email: 'recruiter@example.test', status: 'PENDING' }),
    ]));
    const activatedRecruiterId = await currentUserId('recruiter@example.test');
    const activation = await request(`/admin/recruiters/${activatedRecruiterId}/activate`, 'POST', {}, admin.accessToken);
    expect(await activation.json()).toMatchObject({ id: activatedRecruiterId, status: 'ACTIVE' });
    const { session: recruiter } = await login('recruiter@example.test', recruiterCredentials.verifier);
    expect((await request('/recruiter/organizations', 'GET', undefined, recruiter.accessToken)).status).toBe(200);

    const orgResponse = await request('/recruiter/organizations', 'POST', { name: 'Local Test Company' }, recruiter.accessToken);
    expect(orgResponse.status).toBe(201);
    const org = await orgResponse.json() as { id: string; status: string };
    expect(org.status).toBe('PENDING');
    const opportunityResponse = await request('/recruiter/opportunities', 'POST', {
      organizationId: org.id,
      title: 'Flutter Engineer',
      description: 'Build reliable mobile applications with Flutter and Dart.',
      requiredSkills: ['Flutter'], preferredSkills: ['Dart'],
      requiredWeight: 70, preferredWeight: 20, contextWeight: 10, matchThreshold: 60,
    }, recruiter.accessToken);
    expect(opportunityResponse.status).toBe(201);
    const opportunity = await opportunityResponse.json() as { id: string; status: string };
    expect(opportunity.status).toBe('DRAFT');
    expect((await request(`/recruiter/opportunities/${opportunity.id}/publish`, 'PATCH', {}, recruiter.accessToken)).status).toBe(403);

    const verified = await request(`/admin/analytics/organizations/${org.id}/status`, 'PATCH', { status: 'VERIFIED' }, admin.accessToken);
    expect(verified.status).toBe(200);
    const organizationEvents = await request('/realtime/poll?after=0', 'GET', undefined, recruiter.accessToken);
    expect(await organizationEvents.json()).toMatchObject({
      events: expect.arrayContaining([expect.objectContaining({ type: 'organization.status.updated', data: { organizationId: org.id, status: 'VERIFIED' } })]),
    });
    expect((await request(`/recruiter/opportunities/${opportunity.id}/publish`, 'PATCH', {}, recruiter.accessToken)).status).toBe(200);
    const adminEvents = await request('/realtime/poll?after=0', 'GET', undefined, admin.accessToken);
    expect(await adminEvents.json()).toMatchObject({
      events: expect.arrayContaining([expect.objectContaining({ type: 'recruiter.opportunity.created', data: { opportunityId: opportunity.id } })]),
    });

    const cv = await uploadReadyDocument(learner.accessToken);
    const matchQueued = await request(`/opportunities/${opportunity.id}/match-cv`, 'POST', { documentId: cv.documentId }, learner.accessToken);
    expect(matchQueued.status).toBe(202);
    const queuedMatch = await matchQueued.json() as { assessmentId: string };
    await processJob(testEnv, { type: 'match_cv', ownerId: await currentUserId('candidate@example.test'), assessmentId: queuedMatch.assessmentId });
    const matched = await request(`/opportunities/${opportunity.id}/match-cv/${queuedMatch.assessmentId}`, 'GET', undefined, learner.accessToken);
    expect(await matched.json()).toMatchObject({ status: 'SUCCEEDED', matchedRequiredSkills: ['Flutter'] });

    const applied = await request(`/opportunities/${opportunity.id}/apply`, 'POST', {}, learner.accessToken);
    expect(applied.status).toBe(201);
    const application = await applied.json() as { id: string; status: string };
    expect(application.status).toBe('APPLIED');
    const duplicate = await request(`/opportunities/${opportunity.id}/apply`, 'POST', {}, learner.accessToken);
    expect(await duplicate.json()).toMatchObject({ id: application.id, status: 'APPLIED' });

    const status = await request(`/recruiter/applications/${application.id}/status`, 'PATCH', { status: 'SHORTLISTED' }, recruiter.accessToken);
    expect(status.status).toBe(200);
    expect(await request('/notifications', 'GET', undefined, learner.accessToken).then((response) => response.json())).toMatchObject({
      items: expect.arrayContaining([expect.objectContaining({ type: 'APPLICATION_STATUS' })]),
    });

    const learnerConversations = await request('/conversations', 'GET', undefined, learner.accessToken);
    const conversations = await learnerConversations.json() as Array<{ id: string }>;
    expect(conversations).toHaveLength(1);
    const claimed = await request('/recruiter/conversations', 'POST', { applicationId: application.id }, recruiter.accessToken);
    expect(claimed.status).toBe(200);
    const sent = await request(`/conversations/${conversations[0]!.id}/messages`, 'POST', { body: 'Thank you for reviewing my application.' }, learner.accessToken);
    expect(sent.status).toBe(201);
    const recruiterConversations = await request('/recruiter/conversations', 'GET', undefined, recruiter.accessToken);
    expect(await recruiterConversations.json()).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: conversations[0]!.id }),
    ]));
    const recruiterReply = await request(`/recruiter/conversations/${conversations[0]!.id}/messages`, 'POST', {
      body: 'We have shortlisted your application.',
    }, recruiter.accessToken);
    expect(recruiterReply.status).toBe(201);
    const learnerMessages = await request(`/conversations/${conversations[0]!.id}/messages`, 'GET', undefined, learner.accessToken);
    expect(await learnerMessages.json()).toEqual(expect.arrayContaining([
      expect.objectContaining({ body: 'We have shortlisted your application.' }),
    ]));
    const recruiterUserId = await currentUserId('recruiter@example.test');
    const candidateId = await currentUserId('candidate@example.test');
    const markedRead = await request(`/recruiter/conversations/${conversations[0]!.id}/read`, 'PATCH', {}, recruiter.accessToken);
    expect(markedRead.status).toBe(200);
    expect(await markedRead.json()).toMatchObject({ conversationId: conversations[0]!.id, userId: recruiterUserId });
    const learnerMessageReadState = await testEnv.DB.prepare('SELECT read_at FROM messages WHERE conversation_id=? AND sender_id=?')
      .bind(conversations[0]!.id, candidateId)
      .first<{ read_at: string | null }>();
    expect(learnerMessageReadState?.read_at).toBeTruthy();
    const learnerMarkedRead = await request(`/conversations/${conversations[0]!.id}/read`, 'PATCH', {}, learner.accessToken);
    expect(learnerMarkedRead.status).toBe(200);
    const recruiterReplyReadState = await testEnv.DB.prepare('SELECT read_at FROM messages WHERE conversation_id=? AND sender_id=?')
      .bind(conversations[0]!.id, recruiterUserId)
      .first<{ read_at: string | null }>();
    expect(recruiterReplyReadState?.read_at).toBeTruthy();
    const recruiterEvents = await request('/realtime/poll?after=0', 'GET', undefined, recruiter.accessToken);
    expect(await recruiterEvents.json()).toMatchObject({
      events: expect.arrayContaining([expect.objectContaining({ type: 'conversation.read' })]),
    });
  });

  it('retries a failed Worker queue message before the terminal attempt', async () => {
    const batch = createMessageBatch('interview-mobile-jobs', [{
      id: 'test-queue-retry', timestamp: new Date(), attempts: 1,
      body: { type: 'evaluate_practice', ownerId: 'missing-owner' } as never,
    }]);
    const context = createExecutionContext();
    await worker.queue(batch, testEnv);
    const result = await getQueueResult(batch, context);
    expect(result.retryMessages).toContainEqual({ msgId: 'test-queue-retry' });
  });
});

async function request(path: string, method = 'GET', body?: unknown, token?: string): Promise<Response> {
  return SELF.fetch(`${apiUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function credentials() {
  const salt = base64Url(new Uint8Array(16).fill(7));
  const verifier = base64Url(new Uint8Array(32).fill(19));
  return { salt, verifier };
}

async function login(email: string, verifier: string) {
  const response = await loginResponse(email, verifier);
  expect(response.status).toBe(200);
  return { session: await response.json() as { accessToken: string; refreshToken: string } };
}

async function loginResponse(email: string, verifier: string) {
  const challengeResponse = await request('/auth/challenge', 'POST', { email });
  expect(challengeResponse.status).toBe(200);
  const challenge = await challengeResponse.json() as { challengeId: string; nonce: string };
  const keyBytes = fromBase64Url(verifier);
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${challenge.challengeId}.${challenge.nonce}.${email}`));
  return request('/auth/login', 'POST', {
    email, challengeId: challenge.challengeId, proof: base64Url(new Uint8Array(signature)),
  });
}

async function uploadReadyDocument(token: string) {
  const uploadResponse = await request('/documents/upload-url', 'POST', {
    filename: 'resume.pdf', mime: 'application/pdf', size: 12, kind: 'CV',
  }, token);
  const upload = await uploadResponse.json() as { documentId: string; uploadUrl: string };
  const put = await SELF.fetch(upload.uploadUrl, {
    method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: new Uint8Array(12).fill(45),
  });
  expect(put.status).toBe(200);
  const completed = await request(`/documents/${upload.documentId}/complete`, 'POST', {
    extractedText: 'Flutter and Dart experience. Led REST APIs and reduced latency by 20%.',
  }, token);
  expect(completed.status).toBe(200);
  return { documentId: upload.documentId };
}

async function currentUserId(email: string) {
  const row = await testEnv.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
  if (!row) throw new Error(`No test user found for ${email}`);
  return row.id;
}

function base64Url(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '');
}

function fromBase64Url(value: string) {
  const normalized = value.replace(/-/gu, '+').replace(/_/gu, '/');
  return Uint8Array.from(atob(normalized + '='.repeat((4 - normalized.length % 4) % 4)), (char) => char.charCodeAt(0));
}
