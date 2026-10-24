import { applyD1Migrations, createExecutionContext, createMessageBatch, getQueueResult } from 'cloudflare:test';
import { SELF, env } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateJsonWithGemini } from '../src/ai';
import { sha256, type Bindings, type MobileJob } from '../src/shared';
import worker from '../src/index';

type TestEnv = typeof env & { TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1] };
const testEnv = env as TestEnv;
const apiUrl = 'https://interview.test/api/v1';

beforeEach(async () => {
  await applyD1Migrations(testEnv.DB, testEnv.TEST_MIGRATIONS);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('system coverage: privacy, portals and platform boundaries', () => {
  it('honors profile privacy controls and keeps private CV text out of public profiles', async () => {
    const learner = await seedUser('privacy@example.test', 'LEARNER', 'Privacy Learner');
    const viewer = await seedUser('profile-viewer@example.test', 'LEARNER', 'Profile Viewer');
    const now = new Date().toISOString();
    await testEnv.DB.prepare(`UPDATE users SET bio=? WHERE id=?`).bind('Private biography', learner.id).run();
    await testEnv.DB.prepare(`INSERT INTO documents(id,owner_id,kind,object_key,filename,mime,size,extraction_status,extracted_text,created_at,updated_at)
      VALUES (?,?, 'CV', ?, ?, 'application/pdf', 32, 'READY', ?, ?, ?)`)
      .bind('private-cv', learner.id, `documents/${learner.id}/private-cv`, 'private.pdf', 'PRIVATE_CV_SENTINEL', now, now).run();

    const initial = await request(`/leaderboard/${learner.id}`, 'GET', undefined, viewer.accessToken);
    expect(initial.status).toBe(200);
    expect(await initial.json()).toMatchObject({ email: 'privacy@example.test', bio: 'Private biography', cv: { extractedText: 'PRIVATE_CV_SENTINEL' } });

    const saved = await request('/me/settings', 'PATCH', {
      publicEmail: false, publicBio: false, publicCv: false,
    }, learner.accessToken);
    expect(saved.status).toBe(200);
    const settings = await saved.json() as Record<string, unknown>;
    expect(settings).toMatchObject({ publicEmail: false, publicBio: false, publicCv: false });

    const hidden = await request(`/leaderboard/${learner.id}`, 'GET', undefined, viewer.accessToken);
    expect(hidden.status).toBe(200);
    const hiddenProfile = await hidden.json();
    expect(hiddenProfile).toMatchObject({ email: null, bio: null, cv: null });
    expect(JSON.stringify(hiddenProfile)).not.toContain('PRIVATE_CV_SENTINEL');
  });

  it('exports only consent-eligible research rows and sanitized media aggregates', async () => {
    const admin = await seedUser('admin@example.test', 'UNIVERSITY_ADMIN', 'Admin');
    const consented = await seedUser('consented@example.test', 'LEARNER', 'Consented Learner');
    const revoked = await seedUser('revoked@example.test', 'LEARNER', 'Revoked Learner');
    const consentedPractice = await seedCompletedPractice(consented.id, {
      response: 'CONSENTED_ANSWER_SENTINEL',
      summary: {
        voice: { speakingRateWpm: 130, pauseRatio: 0.2, fillerRate: 0.03 },
        nonVerbal: { eyeContactRatio: 0.8, headPoseStability: 0.9, expressionRange: 0.5 },
        facialScoringConsentVersion: 'facial-scoring-consent.v2',
        transcript: 'RAW_TRANSCRIPT_SENTINEL',
        rawMediaUrl: 'https://private.example/media.mp4',
      },
    });
    const revokedPractice = await seedCompletedPractice(revoked.id, {
      response: 'REVOKED_ANSWER_SENTINEL',
      summary: { voice: { speakingRateWpm: 100 }, nonVerbal: { eyeContactRatio: 0.6 } },
    });
    await testEnv.DB.prepare(`UPDATE user_settings SET research_data_consent=1,research_consent_version='research.v1',
      research_consented_at=?,facial_scoring_consent=1,facial_scoring_consent_version='facial-scoring-consent.v2',
      facial_scoring_consented_at=? WHERE user_id=?`).bind(new Date().toISOString(), new Date().toISOString(), consented.id).run();
    await testEnv.DB.prepare(`UPDATE user_settings SET research_data_consent=0,research_consent_version=NULL,
      research_consented_at=NULL,facial_scoring_consent=0,facial_scoring_consent_version=NULL WHERE user_id=?`).bind(revoked.id).run();

    const now = new Date().toISOString();
    await testEnv.DB.prepare(`INSERT INTO media_captures(id,owner_id,session_id,modality,object_key,mime,size,status,consent_version,consented_at,retain_raw_media,analysis_json,created_at,updated_at)
      VALUES (?,?,?,'VIDEO',?,'video/mp4',32,'ANALYZED','media-consent.v1',?,0,?,?,?)`)
      .bind('media-consented', consented.id, consentedPractice.sessionId, `media/${consented.id}/raw`, now,
        JSON.stringify({ status: 'PARTIAL', modalities: { voice: 'NOT_ANALYZED' }, transcript: 'RAW_TRANSCRIPT_SENTINEL', rawMediaUrl: 'https://private.example/raw.mp4' }), now, now).run();
    await testEnv.DB.prepare(`INSERT INTO media_captures(id,owner_id,session_id,modality,object_key,mime,size,status,consent_version,consented_at,retain_raw_media,analysis_json,created_at,updated_at)
      VALUES (?,?,?,'VIDEO',?,'video/mp4',32,'ANALYZED','media-consent.v1',?,0,?,?,?)`)
      .bind('media-revoked', revoked.id, revokedPractice.sessionId, `media/${revoked.id}/raw`, now,
        JSON.stringify({ status: 'PARTIAL', transcript: 'REVOKED_MEDIA_SENTINEL' }), now, now).run();

    const datasetResponse = await request('/admin/analytics/ai-dataset/export', 'GET', undefined, admin.accessToken);
    expect(datasetResponse.status).toBe(200);
    expect(datasetResponse.headers.get('content-type')).toContain('application/x-ndjson');
    expect(datasetResponse.headers.get('content-disposition')).toContain('.ndjson');
    const dataset = await datasetResponse.text();
    expect(dataset).toContain('CONSENTED_ANSWER_SENTINEL');
    expect(dataset).not.toContain('REVOKED_ANSWER_SENTINEL');
    expect(dataset).not.toContain('RAW_TRANSCRIPT_SENTINEL');
    expect(dataset).not.toContain('rawMediaUrl');

    const mediaResponse = await request('/admin/analytics/ai-dataset/media-label-queue', 'GET', undefined, admin.accessToken);
    expect(mediaResponse.status).toBe(200);
    expect(mediaResponse.headers.get('content-disposition')).toContain('.ndjson');
    const mediaExport = await mediaResponse.text();
    expect(mediaExport).toContain('VOICE_AGGREGATE');
    expect(mediaExport).toContain('FACE_AGGREGATE');
    expect(mediaExport).toContain('uploaded_media');
    expect(mediaExport).not.toContain('REVOKED_MEDIA_SENTINEL');
    expect(mediaExport).not.toContain('RAW_TRANSCRIPT_SENTINEL');
    expect(mediaExport).not.toContain('rawMediaUrl');
    expect(mediaExport).not.toContain('private.example');
    expect(mediaExport).not.toContain(consented.id);
    expect(mediaExport).not.toContain(consentedPractice.sessionId);
  });

  it('isolates recruiter applicants by organization and enforces matching weight totals', async () => {
    const firstRecruiter = await seedUser('first-recruiter@example.test', 'RECRUITER', 'First Recruiter');
    const secondRecruiter = await seedUser('second-recruiter@example.test', 'RECRUITER', 'Second Recruiter');
    const learner = await seedUser('private-candidate@example.test', 'LEARNER', 'Private Candidate');
    const firstOrgResponse = await request('/recruiter/organizations', 'POST', { name: 'First Org' }, firstRecruiter.accessToken);
    const secondOrgResponse = await request('/recruiter/organizations', 'POST', { name: 'Second Org' }, secondRecruiter.accessToken);
    const firstOrg = await firstOrgResponse.json() as { id: string };
    const secondOrg = await secondOrgResponse.json() as { id: string };
    const opportunityBody = (organizationId: string, title: string) => ({
      organizationId, title, description: `${title} description for integration testing`,
      requiredSkills: ['Flutter'], preferredSkills: ['Dart'], requiredWeight: 70,
      preferredWeight: 20, contextWeight: 10, matchThreshold: 60,
    });
    const firstJobResponse = await request('/recruiter/opportunities', 'POST', opportunityBody(firstOrg.id, 'First role'), firstRecruiter.accessToken);
    const secondJobResponse = await request('/recruiter/opportunities', 'POST', opportunityBody(secondOrg.id, 'Second role'), secondRecruiter.accessToken);
    expect(firstJobResponse.status).toBe(201);
    expect(secondJobResponse.status).toBe(201);
    const firstJob = await firstJobResponse.json() as { id: string };
    const secondJob = await secondJobResponse.json() as { id: string };

    const badWeights = await request(`/recruiter/opportunities/${firstJob.id}`, 'PATCH', { requiredWeight: 60, preferredWeight: 20, contextWeight: 10 }, firstRecruiter.accessToken);
    expect(badWeights.status).toBe(400);
    const ownJobs = await request('/recruiter/opportunities?search=First', 'GET', undefined, firstRecruiter.accessToken);
    expect(await ownJobs.json()).toEqual([expect.objectContaining({ id: firstJob.id })]);

    const now = new Date().toISOString();
    await testEnv.DB.prepare(`UPDATE user_settings SET public_email=0,public_bio=0,public_cv=0 WHERE user_id=?`).bind(learner.id).run();
    await testEnv.DB.prepare(`UPDATE users SET bio='DO_NOT_SHOW_BIO' WHERE id=?`).bind(learner.id).run();
    await testEnv.DB.prepare(`INSERT INTO documents(id,owner_id,kind,object_key,filename,mime,size,extraction_status,extracted_text,created_at,updated_at)
      VALUES ('private-recruiter-cv',?,'CV','documents/private-cv','private.pdf','application/pdf',20,'READY','DO_NOT_SHOW_CV',?,?)`)
      .bind(learner.id, now, now).run();
    await testEnv.DB.prepare(`INSERT INTO applications(id,opportunity_id,learner_id,status,created_at,updated_at) VALUES ('first-application',?,?,'APPLIED',?,?)`)
      .bind(firstJob.id, learner.id, now, now).run();

    const ownApplications = await request(`/recruiter/opportunities/${firstJob.id}/applications`, 'GET', undefined, firstRecruiter.accessToken);
    expect(ownApplications.status).toBe(200);
    const applicant = (await ownApplications.json() as Array<Record<string, any>>)[0];
    expect(applicant.learner).toMatchObject({ email: null, bio: null });
    expect(applicant.cv).toBeNull();
    expect(JSON.stringify(applicant)).not.toContain('DO_NOT_SHOW');
    expect((await request(`/recruiter/opportunities/${firstJob.id}/applications`, 'GET', undefined, secondRecruiter.accessToken)).status).toBe(404);
    expect((await request('/recruiter/conversations', 'POST', { applicationId: 'first-application' }, secondRecruiter.accessToken)).status).toBe(404);
    expect((await request(`/recruiter/opportunities/${secondJob.id}/applications`, 'GET', undefined, secondRecruiter.accessToken)).status).toBe(200);
  });

  it('covers admin analytics, CSV escaping, audit filtering, locale import, and leaderboard ties', async () => {
    const admin = await seedUser('portal-admin@example.test', 'UNIVERSITY_ADMIN', 'Portal Admin');
    const first = await seedUser('tie-one@example.test', 'LEARNER', 'Learner, "One"');
    const second = await seedUser('tie-two@example.test', 'LEARNER', 'Learner Two');
    await seedCompletedPractice(first.id, { score: 80 });
    await seedCompletedPractice(second.id, { score: 80 });
    const now = new Date().toISOString();
    await testEnv.DB.batch([
      testEnv.DB.prepare(`INSERT INTO ai_runs(id,owner_id,task,provider,model,prompt_version,status,latency_ms,cost_micros,created_at)
        VALUES ('ai-ok',?,'evaluate_practice','local-v2','test','test.v1','SUCCEEDED',17,0,?)`).bind(first.id, now),
      testEnv.DB.prepare(`INSERT INTO ai_runs(id,owner_id,task,provider,model,prompt_version,status,latency_ms,cost_micros,error_code,created_at)
        VALUES ('ai-failed',?,'evaluate_practice','gemini','test','test.v1','FAILED',35,NULL,'AI_PROVIDER_ERROR',?)`).bind(second.id, now),
      testEnv.DB.prepare(`INSERT INTO audit_logs(id,actor_id,action,target,result,metadata_json,created_at) VALUES ('audit-1',?,'test.action','test-target','SUCCESS','{}',?)`).bind(admin.id, now),
    ]);

    const overview = await request('/admin/analytics/overview', 'GET', undefined, admin.accessToken);
    expect(await overview.json()).toMatchObject({ aiRuns: 2, aiFailures: 1, aiCostMicros: null });
    const leaderboard = await request('/admin/analytics/leaderboard?limit=10', 'GET', undefined, admin.accessToken);
    const ranks = await leaderboard.json() as Array<{ rank: number; averageScore: number | null }>;
    expect(ranks.slice(0, 2).map((row) => row.rank)).toEqual([1, 2]);
    expect(ranks.slice(0, 2).map((row) => row.averageScore)).toEqual([80, 80]);

    const learnerSearch = await request('/admin/analytics/learners?search=tie-one&limit=1', 'GET', undefined, admin.accessToken);
    expect(await learnerSearch.json()).toEqual([expect.objectContaining({ email: first.email, displayName: 'Learner, "One"' })]);
    const csvResponse = await request('/admin/analytics/learners/export?search=tie-one', 'GET', undefined, admin.accessToken);
    const csv = await csvResponse.text();
    expect(csvResponse.headers.get('content-type')).toContain('text/csv');
    expect(csv).toContain('"Learner, ""One"""');
    const auditRows = await (await request('/admin/audit?action=test.action', 'GET', undefined, admin.accessToken)).json();
    expect(auditRows).toEqual([
      expect.objectContaining({ action: 'test.action', target: 'test-target' }),
    ]);
    const auditCsv = await request('/admin/audit/export?action=test.action', 'GET', undefined, admin.accessToken);
    expect(auditCsv.headers.get('content-disposition')).toContain('.csv');
    expect(await auditCsv.text()).toContain('test.action');

    const imported = await request('/admin/i18n/catalogs/import', 'POST', {
      locale: 'fr', name: 'Français', entries: { practice: 'Pratiquer' }, sourceFile: 'test.xlsx',
    }, admin.accessToken);
    expect(imported.status).toBe(201);
    expect(await imported.json()).toMatchObject({ locale: 'fr', version: 1, entries: { practice: 'Pratiquer' } });
    const publicCatalog = await request('/i18n/catalog?locale=fr');
    expect(await publicCatalog.json()).toMatchObject({ locale: 'fr', entries: { practice: 'Pratiquer' } });
    expect((await request('/admin/analytics/overview', 'GET', undefined, first.accessToken)).status).toBe(403);
  });

  it('pages realtime events by owner and advances through the cursor', async () => {
    const learner = await seedUser('events-owner@example.test', 'LEARNER', 'Events owner');
    const other = await seedUser('events-other@example.test', 'LEARNER', 'Events other');
    const statements = Array.from({ length: 52 }, (_, index) => testEnv.DB.prepare(
      'INSERT INTO realtime_events(user_id,event_type,data_json,created_at) VALUES (?,?,?,?)',
    ).bind(learner.id, `owner.event.${index}`, JSON.stringify({ index }), new Date(Date.now() + index).toISOString()));
    statements.push(testEnv.DB.prepare('INSERT INTO realtime_events(user_id,event_type,data_json,created_at) VALUES (?,?,?,?)')
      .bind(other.id, 'other.private', '{}', new Date().toISOString()));
    await testEnv.DB.batch(statements);

    const firstPageResponse = await request('/realtime/poll?after=0', 'GET', undefined, learner.accessToken);
    const firstPage = await firstPageResponse.json() as { events: Array<{ id: number; type: string }>; cursor: number };
    expect(firstPage.events).toHaveLength(50);
    expect(firstPage.events.every((event) => event.type.startsWith('owner.event.'))).toBe(true);
    const secondPageResponse = await request(`/realtime/poll?after=${firstPage.cursor}`, 'GET', undefined, learner.accessToken);
    const secondPage = await secondPageResponse.json() as { events: Array<{ id: number; type: string }>; cursor: number };
    expect(secondPage.events).toHaveLength(2);
    expect(secondPage.events.every((event) => event.type.startsWith('owner.event.'))).toBe(true);
    const otherEvents = await request('/realtime/poll?after=0', 'GET', undefined, other.accessToken);
    expect(await otherEvents.json()).toMatchObject({ events: [expect.objectContaining({ type: 'other.private' })] });
  });

  it('rejects invalid, mismatched, expired, and replayed signed uploads', async () => {
    const learner = await seedUser('uploads@example.test', 'LEARNER', 'Upload owner');
    expect((await request('/documents/upload-url', 'POST', { filename: 'large.pdf', mime: 'application/pdf', size: 20 * 1024 * 1024 + 1 }, learner.accessToken)).status).toBe(413);

    const created = await request('/documents/upload-url', 'POST', { filename: 'small.pdf', mime: 'application/pdf', size: 3 }, learner.accessToken);
    const upload = await created.json() as { documentId: string; uploadUrl: string };
    expect((await SELF.fetch(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: new Uint8Array([1, 2]) })).status).toBe(413);
    expect((await SELF.fetch(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: new Uint8Array([1, 2, 3]) })).status).toBe(400);
    expect((await SELF.fetch(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: new Uint8Array([1, 2, 3]) })).status).toBe(200);
    expect((await SELF.fetch(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: new Uint8Array([1, 2, 3]) })).status).toBe(401);

    const expired = await request('/documents/upload-url', 'POST', { filename: 'expired.pdf', mime: 'application/pdf', size: 1 }, learner.accessToken);
    const expiredUpload = await expired.json() as { documentId: string; uploadUrl: string };
    await testEnv.DB.prepare('UPDATE upload_tokens SET expires_at=? WHERE id=?').bind('2000-01-01T00:00:00.000Z', expiredUpload.documentId).run();
    expect((await SELF.fetch(expiredUpload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: new Uint8Array([1]) })).status).toBe(401);
  });

  it('validates Gemini JSON responses and records provider failures without requiring a secret', async () => {
    const user = await seedUser('ai-provider@example.test', 'LEARNER', 'AI User');
    const testBindings = { ...testEnv, GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'test-model' } as Bindings;
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: '{"reply":"A specific suggestion"}' }] } }],
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 4 },
    }), { status: 200, headers: { 'content-type': 'application/json' } })));
    await expect(generateJsonWithGemini<{ reply: string }>({
      env: testBindings, ownerId: user.id, task: 'practice_chat', promptVersion: 'coverage.v1', prompt: 'test',
      schema: { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'] },
    })).resolves.toMatchObject({ value: { reply: 'A specific suggestion' }, model: 'test-model' });

    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'not-json' }] } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } })));
    await expect(generateJsonWithGemini({
      env: testBindings, ownerId: user.id, task: 'practice_chat', promptVersion: 'coverage.v1', prompt: 'test', schema: {},
    })).rejects.toThrow();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('provider unavailable', { status: 503 })));
    await expect(generateJsonWithGemini({
      env: testBindings, ownerId: user.id, task: 'practice_chat', promptVersion: 'coverage.v1', prompt: 'test', schema: {},
    })).rejects.toThrow('AI_PROVIDER_HTTP_503');

    const telemetry = await testEnv.DB.prepare('SELECT status,error_code FROM ai_runs WHERE owner_id=?')
      .bind(user.id).all<{ status: string; error_code: string | null }>();
    expect(telemetry.results.map((row) => row.status).sort()).toEqual(['FAILED', 'FAILED', 'SUCCEEDED']);
    expect(telemetry.results.filter((row) => row.status === 'FAILED').every((row) => row.error_code === 'AI_PROVIDER_ERROR' || row.error_code === 'AI_PROVIDER_HTTP_503')).toBe(true);
  });

  it('aborts a stalled Gemini request and records timeout telemetry', async () => {
    const user = await seedUser('ai-timeout@example.test', 'LEARNER', 'Timeout User');
    const testBindings = { ...testEnv, GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'test-model' } as Bindings;
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Request aborted', 'AbortError')));
      })));

    const pending = generateJsonWithGemini({
      env: testBindings, ownerId: user.id, task: 'practice_chat',
      promptVersion: 'coverage.timeout.v1', prompt: 'wait', schema: {},
    });
    const rejected = expect(pending).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(12_001);
    await rejected;
    const telemetry = await testEnv.DB.prepare('SELECT status,error_code FROM ai_runs WHERE owner_id=?')
      .bind(user.id).all<{ status: string; error_code: string | null }>();
    expect(telemetry.results).toEqual([
      expect.objectContaining({ status: 'FAILED', error_code: 'AI_PROVIDER_ERROR' }),
    ]);
  });

  it('composes interview and presentation scores from only available consented signals', async () => {
    const consented = await seedUser('score-consented@example.test', 'LEARNER', 'Consented scorer');
    await testEnv.DB.prepare(`UPDATE user_settings SET facial_scoring_consent=1,
      facial_scoring_consent_version='facial-scoring-consent.v2',facial_scoring_consented_at=? WHERE user_id=?`)
      .bind(new Date().toISOString(), consented.id).run();
    const interview = await seedCompletedPractice(consented.id, {
      summary: {
        confidence: 0.9,
        featureSetVersion: 'realtime-coaching.v2',
        facialScoringConsentVersion: 'facial-scoring-consent.v2',
        voice: { speakingRateWpm: 130, pauseRatio: 0.2, fillerRate: 0.03 },
        nonVerbal: { eyeContactRatio: 0.8, headPoseStability: 0.9, expressionRange: 0.5 },
      },
    });
    await testEnv.DB.prepare("UPDATE practice_evaluations SET status='QUEUED',score=NULL,feedback_json=NULL WHERE session_id=?")
      .bind(interview.sessionId).run();
    const interviewBatch = createMessageBatch('interview-mobile-jobs', [{
      id: 'interview-score-composition', timestamp: new Date(), attempts: 1,
      body: { type: 'evaluate_practice', ownerId: consented.id, sessionId: interview.sessionId } as MobileJob,
    }]);
    await worker.queue(interviewBatch, testEnv);
    const interviewEvaluation = await testEnv.DB.prepare('SELECT score,feedback_json FROM practice_evaluations WHERE session_id=?')
      .bind(interview.sessionId).first<{ score: number; feedback_json: string }>();
    const interviewFeedback = JSON.parse(interviewEvaluation!.feedback_json) as {
      scoreComposition: Record<string, unknown>; breakdown: Array<{ key: string; weight: number }>;
    };
    expect(interviewEvaluation!.score).toBeGreaterThanOrEqual(0);
    expect(interviewEvaluation!.score).toBeLessThanOrEqual(100);
    expect(interviewFeedback.scoreComposition).toMatchObject({
      contentWeight: 70, deliveryWeight: 30, targetContentWeight: 70,
      targetDeliveryWeight: 30, voice: true, nonVerbal: true, status: 'READY',
    });
    expect(interviewFeedback.breakdown.map((item) => item.key)).toEqual([
      'coverage', 'specificity', 'structure', 'clarity', 'concision',
      'eye-contact', 'head-pose', 'expression-range', 'speaking-rate', 'pause-fillers',
    ]);
    expect(interviewFeedback.breakdown.reduce((sum, item) => sum + item.weight, 0)).toBe(100);

    const unconsented = await seedUser('score-no-consent@example.test', 'LEARNER', 'No-consent scorer');
    const presentation = await seedCompletedPractice(unconsented.id, {
      summary: {
        confidence: 0.95,
        featureSetVersion: 'realtime-coaching.v2',
        facialScoringConsentVersion: 'facial-scoring-consent.v2',
        voice: { pauseRatio: 0.2, fillerRate: 0.03 },
        nonVerbal: { eyeContactRatio: 1, headPoseStability: 1, expressionRange: 1 },
      },
    });
    await testEnv.DB.prepare("UPDATE question_sets SET mode='PRESENTATION' WHERE id=?")
      .bind(presentation.questionSetId).run();
    await testEnv.DB.prepare("UPDATE practice_evaluations SET status='QUEUED',score=NULL,feedback_json=NULL WHERE session_id=?")
      .bind(presentation.sessionId).run();
    const presentationBatch = createMessageBatch('interview-mobile-jobs', [{
      id: 'presentation-score-composition', timestamp: new Date(), attempts: 1,
      body: { type: 'evaluate_practice', ownerId: unconsented.id, sessionId: presentation.sessionId } as MobileJob,
    }]);
    await worker.queue(presentationBatch, testEnv);
    const presentationEvaluation = await testEnv.DB.prepare('SELECT score,feedback_json FROM practice_evaluations WHERE session_id=?')
      .bind(presentation.sessionId).first<{ score: number; feedback_json: string }>();
    const presentationFeedback = JSON.parse(presentationEvaluation!.feedback_json) as {
      scoreComposition: Record<string, unknown>; breakdown: Array<{ key: string; weight: number }>;
    };
    expect(presentationFeedback.scoreComposition).toMatchObject({
      contentWeight: 95, deliveryWeight: 5, targetContentWeight: 60,
      targetDeliveryWeight: 40, voice: true, nonVerbal: false, status: 'READY',
    });
    expect(presentationFeedback.breakdown.map((item) => item.key)).toEqual([
      'coverage', 'specificity', 'structure', 'clarity', 'concision', 'pause-fillers',
    ]);
    expect(presentationFeedback.breakdown.reduce((sum, item) => sum + item.weight, 0)).toBe(100);
  });

  it('marks terminal queue jobs failed and records failure telemetry', async () => {
    const user = await seedUser('queue-owner@example.test', 'LEARNER', 'Queue owner');
    const practice = await seedCompletedPractice(user.id, { score: 50 });
    await testEnv.DB.prepare("UPDATE practice_evaluations SET status='QUEUED' WHERE session_id=?").bind(practice.sessionId).run();
    await testEnv.DB.prepare(`CREATE TRIGGER fail_terminal_evaluation_success BEFORE UPDATE ON practice_evaluations
      WHEN NEW.status='SUCCEEDED' BEGIN SELECT RAISE(FAIL,'injected queue failure'); END`).run();
    const batch = createMessageBatch('interview-mobile-jobs', [{
      id: 'terminal-evaluation', timestamp: new Date(), attempts: 3,
      body: { type: 'evaluate_practice', ownerId: user.id, sessionId: practice.sessionId } as MobileJob,
    }]);
    const context = createExecutionContext();
    await worker.queue(batch, testEnv);
    const result = await getQueueResult(batch, context);
    expect(result.explicitAcks).toContain('terminal-evaluation');
    const evaluation = await testEnv.DB.prepare('SELECT status,error_code FROM practice_evaluations WHERE session_id=?')
      .bind(practice.sessionId).first<{ status: string; error_code: string | null }>();
    expect(evaluation).toMatchObject({ status: 'FAILED', error_code: 'WORKER_FAILED' });
    const telemetry = await testEnv.DB.prepare("SELECT status,error_code FROM ai_runs WHERE owner_id=? AND task='evaluate_practice' ORDER BY created_at DESC LIMIT 1")
      .bind(user.id).first<{ status: string; error_code: string | null }>();
    expect(telemetry).toMatchObject({ status: 'FAILED', error_code: 'WORKER_FAILED' });
  });

  it('retries queue jobs before the terminal attempt', async () => {
    const user = await seedUser('queue-retry@example.test', 'LEARNER', 'Retry owner');
    const practice = await seedCompletedPractice(user.id, { score: 50 });
    await testEnv.DB.prepare("UPDATE practice_evaluations SET status='QUEUED' WHERE session_id=?").bind(practice.sessionId).run();
    await testEnv.DB.prepare(`CREATE TRIGGER fail_retry_evaluation_success BEFORE UPDATE ON practice_evaluations
      WHEN NEW.status='SUCCEEDED' BEGIN SELECT RAISE(FAIL,'injected queue failure'); END`).run();
    const batch = createMessageBatch('interview-mobile-jobs', [{
      id: 'retry-evaluation', timestamp: new Date(), attempts: 2,
      body: { type: 'evaluate_practice', ownerId: user.id, sessionId: practice.sessionId } as MobileJob,
    }]);
    const context = createExecutionContext();
    await worker.queue(batch, testEnv);
    const result = await getQueueResult(batch, context);
    expect(result.retryMessages).toEqual([expect.objectContaining({ msgId: 'retry-evaluation' })]);
    const evaluation = await testEnv.DB.prepare('SELECT status,error_code FROM practice_evaluations WHERE session_id=?')
      .bind(practice.sessionId).first<{ status: string; error_code: string | null }>();
    expect(evaluation).toMatchObject({ status: 'QUEUED', error_code: null });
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

async function seedUser(email: string, role: 'LEARNER' | 'RECRUITER' | 'UNIVERSITY_ADMIN', displayName: string) {
  const id = crypto.randomUUID();
  const accessToken = `coverage-token-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await testEnv.DB.batch([
    testEnv.DB.prepare(`INSERT INTO users(id,email,display_name,bio,roles_json,password_salt,password_verifier,created_at,updated_at)
      VALUES (?,?,?,?,?,'salt','verifier',?,?)`).bind(id, email, displayName, null, JSON.stringify([role]), now, now),
    testEnv.DB.prepare('INSERT INTO user_settings(user_id,updated_at) VALUES (?,?)').bind(id, now),
    testEnv.DB.prepare(`INSERT INTO sessions(token_hash,user_id,kind,expires_at,created_at,family_id) VALUES (?,?,'ACCESS',?,?,?)`)
      .bind(await sha256(accessToken), id, new Date(Date.now() + 60 * 60_000).toISOString(), now, `family-${id}`),
  ]);
  return { id, email, accessToken };
}

async function seedCompletedPractice(ownerId: string, options: {
  response?: string; score?: number; summary?: Record<string, unknown>;
} = {}) {
  const questionSetId = crypto.randomUUID();
  const questionId = crypto.randomUUID();
  const sessionId = crypto.randomUUID();
  const evaluationId = crypto.randomUUID();
  const now = new Date().toISOString();
  await testEnv.DB.batch([
    testEnv.DB.prepare(`INSERT INTO question_sets(id,owner_id,title,mode,language,duration_seconds,status,created_at,updated_at)
      VALUES (?,?,?,'INTERVIEW','en',600,'PUBLISHED',?,?)`).bind(questionSetId, ownerId, 'Coverage set', now, now),
    testEnv.DB.prepare(`INSERT INTO questions(id,question_set_id,prompt,category,difficulty,question_order) VALUES (?,?,?,'EXPERIENCE','EASY',0)`)
      .bind(questionId, questionSetId, 'Describe a measurable project result.'),
    testEnv.DB.prepare(`INSERT INTO practice_sessions(id,owner_id,question_set_id,status,current_question_order,started_at,completed_at,coaching_summary_json,coaching_status,created_at,updated_at)
      VALUES (?,?,?,'COMPLETED',1,?,?,?,'READY',?,?)`)
      .bind(sessionId, ownerId, questionSetId, now, now, JSON.stringify(options.summary ?? {}), now, now),
    testEnv.DB.prepare(`INSERT INTO session_answers(id,session_id,question_id,response,revision,answered_at) VALUES (?,?,?, ?,1,?)`)
      .bind(crypto.randomUUID(), sessionId, questionId, options.response ?? 'I delivered a measurable result.', now),
    testEnv.DB.prepare(`INSERT INTO practice_evaluations(id,owner_id,session_id,status,score,feedback_json,completed_at,created_at,updated_at)
      VALUES (?,?,?,'SUCCEEDED',?,?, ?,?,?)`)
      .bind(evaluationId, ownerId, sessionId, options.score ?? 80, JSON.stringify({ summary: 'Good evidence', strengths: ['specific'] }), now, now, now),
  ]);
  return { questionSetId, questionId, sessionId, evaluationId };
}
