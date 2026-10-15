import { addEvent, nowIso, readJson, type Bindings, type MobileJob } from './shared';

type QuestionSetRow = {
  id: string; owner_id: string; document_id: string | null; title: string; mode: string;
  language: string; duration_seconds: number; status: string;
};
type DocumentRow = { id: string; filename: string; extracted_text: string | null };
type SessionRow = { id: string; owner_id: string; status: string };
type AnswerRow = { response: string };
type OpportunityRow = {
  id: string; title: string; description: string; required_skills_json: string;
  preferred_skills_json: string;
};
type AssessmentRow = { id: string; owner_id: string; document_id: string; opportunity_id: string; status: string };
type MediaRow = { id: string; owner_id: string; object_key: string; retain_raw_media: number };

function words(value: string): string[] {
  return value.toLowerCase().match(/[\p{L}\p{N}+#.]+/gu) ?? [];
}

function questionPrompts(text: string, count: number, mode: string, language: string): string[] {
  const lowerText = text.toLowerCase();
  const has = (pattern: RegExp) => pattern.test(lowerText);
  const english = language === 'en';
  const skillPrompts: string[] = [];

  if (has(/\bflutter\b/u) || has(/\bdart\b/u)) {
    skillPrompts.push(english
      ? 'Your CV mentions Flutter and Dart. Describe a feature you built with them, your role, and the result.'
      : 'CV của bạn có nhắc đến Flutter và Dart. Hãy kể về một tính năng bạn đã xây dựng, vai trò và kết quả cụ thể của bạn.');
  }
  if (has(/\bgetx\b/u) || has(/\bbloc\b/u) || has(/\briverpod\b/u)) {
    const stateTools = ['GetX', 'BLoC', 'Riverpod'].filter((tool) => has(new RegExp(`\\b${tool.toLowerCase()}\\b`, 'u')));
    skillPrompts.push(english
      ? `Your CV lists ${stateTools.join(', ')}. How did you choose a state-management approach, and what trade-off did you encounter?`
      : `CV có nhắc đến ${stateTools.join(', ')}. Bạn chọn cách quản lý trạng thái như thế nào và đã gặp điểm đánh đổi nào?`);
  }
  if (has(/restful|rest\s*api|\bjson\b/u)) {
    skillPrompts.push(english
      ? 'How do you handle loading, empty, timeout, and error states when integrating a REST API? Give a concrete example.'
      : 'Khi tích hợp REST API, bạn xử lý trạng thái đang tải, dữ liệu rỗng, timeout và lỗi như thế nào? Hãy nêu một ví dụ cụ thể.');
  }
  if (has(/firebase|firestore|push notification/u)) {
    skillPrompts.push(english
      ? 'Describe a feature you implemented with Firebase. How did you handle user data and failure cases?'
      : 'Hãy mô tả một tính năng bạn đã triển khai với Firebase. Bạn xử lý dữ liệu người dùng và các trường hợp lỗi ra sao?');
  }
  if (has(/reactjs|react\.js|\btypescript\b/u)) {
    skillPrompts.push(english
      ? 'Your CV also mentions React and TypeScript. Describe how you kept a feature reliable as it moved from UI to API.'
      : 'CV cũng nhắc đến React và TypeScript. Hãy mô tả cách bạn đảm bảo một tính năng hoạt động ổn định từ giao diện đến API.');
  }

  const interview = english ? [
    'Please introduce yourself and explain the role you are looking for.',
    'Choose a project from your CV that you are proud of. What was your role and what changed because of your work?',
    ...skillPrompts,
    'Tell me about a difficult bug or technical problem you solved. How did you find the cause and verify the fix?',
    'Describe a time you worked with others to deliver a goal. What did you contribute?',
    'If you revisited one project on your CV, what would you improve first and why?',
  ] : [
    'Hãy giới thiệu ngắn gọn về bản thân và vị trí bạn đang hướng tới.',
    'Hãy chọn một dự án trong CV mà bạn tự hào. Vai trò của bạn là gì và kết quả ra sao?',
    ...skillPrompts,
    'Hãy kể về một lỗi khó hoặc vấn đề kỹ thuật bạn đã giải quyết. Bạn tìm nguyên nhân và xác nhận cách sửa như thế nào?',
    'Hãy kể về một lần bạn phối hợp với người khác để hoàn thành mục tiêu. Đóng góp của bạn là gì?',
    'Nếu được làm lại một dự án trong CV, bạn sẽ cải thiện điều gì trước tiên và vì sao?',
  ];
  const presentation = english ? [
    'Present the main goal of your experience in your CV.',
    'Explain one technical idea from your work to someone new to the topic.',
    'Show evidence for one result you achieved and explain its impact.',
    'How would you structure a short presentation about your project?',
    'End with one clear recommendation or next action for your audience.',
  ] : [
    'Hãy trình bày mục tiêu chính trong kinh nghiệm của bạn trong CV.',
    'Giải thích một ý tưởng kỹ thuật trong công việc của bạn cho người mới tìm hiểu chủ đề.',
    'Nêu bằng chứng cho một kết quả bạn đạt được và giải thích tác động của kết quả đó.',
    'Bạn sẽ sắp xếp một bài trình bày ngắn về dự án của mình theo những ý nào?',
    'Hãy kết thúc bằng một đề xuất hoặc hành động tiếp theo rõ ràng cho người nghe.',
  ];
  const selected = mode === 'PRESENTATION' ? presentation : interview;
  const wanted = Math.min(Math.max(count, 1), 20);
  while (selected.length < wanted) selected.push(english
    ? 'What would you learn next to become more effective in this role?'
    : 'Bạn muốn học thêm điều gì để làm việc hiệu quả hơn trong vị trí này?');
  return selected.slice(0, wanted);
}

function scoreAnswers(answers: AnswerRow[]): { score: number; feedback: Record<string, unknown> } {
  const responses = answers.map((item) => item.response.trim());
  const wordsTotal = responses.reduce((sum, text) => sum + words(text).length, 0);
  const answered = responses.filter(Boolean).length;
  const coverage = answers.length ? answered / answers.length : 0;
  const detail = Math.min(1, wordsTotal / Math.max(100, answers.length * 45));
  const structure = responses.filter((text) => /because|therefore|first|result|kết quả|vì|do đó/iu.test(text)).length / Math.max(1, answered);
  const score = Math.round(Math.max(35, Math.min(96, 42 + coverage * 28 + detail * 18 + structure * 8)));
  const feedback = {
    scoreVersion: 'local-v1',
    summary: answered ? `Bạn đã trả lời ${answered} câu hỏi. Điểm hiện dựa trên mức độ hoàn thành, độ cụ thể và cấu trúc câu trả lời.` : 'Bạn chưa ghi lại câu trả lời nào. Hãy thử lại và trả lời từng câu bằng ví dụ cụ thể.',
    strengths: answered ? ['Hoàn thành phần luyện tập', 'Có cơ hội trình bày kinh nghiệm cá nhân'] : [],
    improvements: ['Bổ sung bối cảnh, hành động và kết quả cho mỗi ví dụ', 'Liên hệ câu trả lời với kỹ năng được hỏi'],
    confidence: answered ? 0.66 : 0.3,
    breakdown: [
      { label: 'Mức độ hoàn thành', score: Math.round(coverage * 100), weight: 40, evidence: `${answered}/${answers.length} câu có nội dung` },
      { label: 'Độ cụ thể', score: Math.round(detail * 100), weight: 35, evidence: `${wordsTotal} từ trong các câu trả lời` },
      { label: 'Cấu trúc', score: Math.round(structure * 100), weight: 25, evidence: 'Tìm các dấu hiệu nêu lý do, trình tự và kết quả' },
    ],
    scoreComposition: { coverage: Math.round(coverage * 100), detail: Math.round(detail * 100), structure: Math.round(structure * 100) },
  };
  return { score, feedback };
}

export async function processJob(env: Bindings, job: MobileJob): Promise<void> {
  const db = env.DB;
  const now = nowIso();

  if (job.type === 'generate_questions') {
    const set = await db.prepare('SELECT id, owner_id, document_id, title, mode, language, duration_seconds, status FROM question_sets WHERE id = ? AND owner_id = ?')
      .bind(job.questionSetId, job.ownerId).first<QuestionSetRow>();
    if (!set || set.status !== 'GENERATING') return;
    const document = set.document_id
      ? await db.prepare('SELECT id, filename, extracted_text FROM documents WHERE id = ? AND owner_id = ?').bind(set.document_id, job.ownerId).first<DocumentRow>()
      : null;
    const prompts = questionPrompts(document?.extracted_text ?? '', job.questionCount, set.mode, set.language);
    const statements = prompts.map((prompt, index) => db.prepare('INSERT OR IGNORE INTO questions(id, question_set_id, prompt, category, difficulty, question_order, source_section) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), set.id, prompt, index === 0 ? 'INTRODUCTION' : 'EXPERIENCE', index < 2 ? 'EASY' : 'MEDIUM', index, 'CV'));
    statements.push(db.prepare("UPDATE question_sets SET status = 'READY', generation_error = NULL, updated_at = ? WHERE id = ? AND owner_id = ?")
      .bind(now, set.id, job.ownerId));
    await db.batch(statements);
    await addEvent(db, job.ownerId, 'question-set.ready', { questionSetId: set.id });
    return;
  }

  if (job.type === 'evaluate_practice') {
    const session = await db.prepare('SELECT id, owner_id, status FROM practice_sessions WHERE id = ? AND owner_id = ?').bind(job.sessionId, job.ownerId).first<SessionRow>();
    const evaluation = await db.prepare('SELECT id, status FROM practice_evaluations WHERE session_id = ?').bind(job.sessionId).first<{ id: string; status: string }>();
    if (!session || !evaluation || session.status !== 'COMPLETED' || evaluation.status === 'SUCCEEDED') return;
    const answers = await db.prepare('SELECT response FROM session_answers WHERE session_id = ?').bind(job.sessionId).all<AnswerRow>();
    const result = scoreAnswers(answers.results);
    await db.batch([
      db.prepare("UPDATE practice_evaluations SET status = 'SUCCEEDED', score = ?, feedback_json = ?, completed_at = ?, updated_at = ? WHERE id = ?")
        .bind(result.score, JSON.stringify(result.feedback), now, now, evaluation.id),
      db.prepare('UPDATE practice_sessions SET updated_at = ? WHERE id = ?').bind(now, session.id),
    ]);
    await addEvent(db, job.ownerId, 'practice.evaluation.ready', { sessionId: session.id });
    return;
  }

  if (job.type === 'match_cv') {
    const assessment = await db.prepare('SELECT id, owner_id, document_id, opportunity_id, status FROM cv_assessments WHERE id = ? AND owner_id = ?').bind(job.assessmentId, job.ownerId).first<AssessmentRow>();
    if (!assessment || assessment.status === 'SUCCEEDED') return;
    const [document, opportunity] = await Promise.all([
      db.prepare('SELECT id, filename, extracted_text FROM documents WHERE id = ? AND owner_id = ?').bind(assessment.document_id, job.ownerId).first<DocumentRow>(),
      db.prepare('SELECT id, title, description, required_skills_json, preferred_skills_json FROM opportunities WHERE id = ? AND status = \'PUBLISHED\'').bind(assessment.opportunity_id).first<OpportunityRow>(),
    ]);
    if (!document || !opportunity) {
      await db.prepare("UPDATE cv_assessments SET status = 'FAILED', updated_at = ? WHERE id = ?").bind(now, assessment.id).run();
      return;
    }
    const text = (document.extracted_text ?? '').toLowerCase();
    const required = readJson<string[]>(opportunity.required_skills_json, []);
    const preferred = readJson<string[]>(opportunity.preferred_skills_json, []);
    const matchedRequired = required.filter((skill) => text.includes(skill.toLowerCase()));
    const matchedPreferred = preferred.filter((skill) => text.includes(skill.toLowerCase()));
    const missingRequired = required.filter((skill) => !matchedRequired.includes(skill));
    const score = Math.round((required.length ? matchedRequired.length / required.length * 70 : 0) + (preferred.length ? matchedPreferred.length / preferred.length * 20 : 0) + (text.length > 500 ? 10 : text.length > 150 ? 5 : 0));
    const result = {
      assessmentId: assessment.id, status: 'SUCCEEDED', document: { id: document.id, filename: document.filename, extractionStatus: 'READY', extractedText: document.extracted_text },
      score, threshold: 60, eligibleForInterview: score >= 60, matchedRequiredSkills: matchedRequired, missingRequiredSkills: missingRequired,
      matchedPreferredSkills: matchedPreferred,
      evidence: { required: matchedRequired.map((skill) => ({ skill, excerpt: excerpt(text, skill) })), preferred: matchedPreferred.map((skill) => ({ skill, excerpt: excerpt(text, skill) })) },
      scoreBreakdown: { required: required.length ? matchedRequired.length / required.length * 70 : 0, preferred: preferred.length ? matchedPreferred.length / preferred.length * 20 : 0, context: text.length > 500 ? 10 : 5 },
      weights: { required: 70, preferred: 20, context: 10 }, methodology: 'local-v1 keyword evidence; informational demo assessment',
      opportunityTitle: opportunity.title,
    };
    await db.prepare("UPDATE cv_assessments SET status = 'SUCCEEDED', score = ?, result_json = ?, updated_at = ? WHERE id = ?")
      .bind(score, JSON.stringify(result), now, assessment.id).run();
    await addEvent(db, job.ownerId, 'cv-match.ready', { assessmentId: assessment.id, opportunityId: assessment.opportunity_id });
    return;
  }

  const capture = await db.prepare('SELECT id, owner_id, object_key, retain_raw_media FROM media_captures WHERE id = ? AND owner_id = ?').bind(job.captureId, job.ownerId).first<MediaRow>();
  if (!capture) return;
  const analysis = {
    status: 'PARTIAL', reason: 'Local-v1 demo analysis stores capture metadata only; no external AI provider was called.',
    completedAt: now, modalities: { voice: 'NOT_ANALYZED', nonVerbal: 'NOT_ANALYZED' },
  };
  await db.prepare("UPDATE media_captures SET status = 'ANALYZED', analysis_json = ?, updated_at = ? WHERE id = ?")
    .bind(JSON.stringify(analysis), now, capture.id).run();
  if (!capture.retain_raw_media) await env.FILES.delete(capture.object_key);
  await addEvent(db, job.ownerId, 'media.analyzed', { captureId: capture.id });
}

function excerpt(text: string, skill: string): string {
  const index = text.indexOf(skill.toLowerCase());
  if (index < 0) return '';
  return text.slice(Math.max(0, index - 48), Math.min(text.length, index + skill.length + 72)).trim();
}
