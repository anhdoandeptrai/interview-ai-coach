import { z } from 'zod';
import { PracticeMode, QuestionDifficulty } from '@prisma/client';
import { callJsonAi } from './http-provider';

export const generatedQuestionSchema = z.object({
  prompt: z.string().min(5).max(1000),
  category: z.string().min(2).max(80),
  difficulty: z.nativeEnum(QuestionDifficulty),
});

export const generatedQuestionsSchema = z.array(generatedQuestionSchema).min(1).max(50);

export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;

export type QuestionGenerationResult = {
  questions: GeneratedQuestion[];
  provider: string;
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostMicros: number;
};

function normalizeQuestionLanguage(language?: string) {
  return language?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

function extractTopics(context: string): string[] {
  const stopWords = new Set([
    'with', 'from', 'that', 'this', 'have', 'your', 'will', 'about', 'using',
    'and', 'the', 'for', 'into', 'you', 'are', 'has', 'was', 'were', 'their',
    'của', 'và', 'cho', 'trong', 'với', 'các', 'một', 'được', 'người', 'có',
  ]);
  const words = context.toLowerCase().match(/[a-zÀ-ỹ][a-zÀ-ỹ0-9+#.-]{2,}/gi) ?? [];
  const counts = new Map<string, number>();
  for (const word of words) {
    const normalized = word.replace(/[.,;:()[\]{}]/g, '');
    if (normalized.length < 3 || stopWords.has(normalized)) continue;
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 8)
    .map(([word]) => word);
}

function buildLocalQuestions(context: string, count: number, mode: PracticeMode, language = 'en'): GeneratedQuestion[] {
  const topics = extractTopics(context);
  const focus = topics.length ? topics.slice(0, 3).join(', ') : 'your experience and projects';
  const excerpt = context.replace(/\s+/g, ' ').trim().slice(0, 220);
  const interviewTemplates: GeneratedQuestion[] = language === 'vi' ? [
    { prompt: `Dựa trên kinh nghiệm của bạn với ${focus}, hãy mô tả quyết định quan trọng nhất và bảo vệ đánh đổi bạn đã chọn.`, category: 'kinh-nghiem', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Hãy trình bày một vấn đề cụ thể liên quan đến ${focus}: bối cảnh, hành động và kết quả thay đổi như thế nào?`, category: 'giai-quyet-van-de', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Bạn sẽ cải thiện độ tin cậy, bảo mật hoặc khả năng bảo trì của dự án ${focus} như thế nào?`, category: 'kien-truc', difficulty: QuestionDifficulty.HARD },
    { prompt: `Hãy kể về một phản hồi khó tiếp nhận trong công việc tương tự “${excerpt}”. Bạn đã thay đổi điều gì?`, category: 'hanh-vi', difficulty: QuestionDifficulty.EASY },
    { prompt: `Chỉ số nào chứng minh rằng công việc của bạn với ${focus} đã thành công?`, category: 'tac-dong', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Hãy giải thích một ý tưởng kỹ thuật trong ${focus} cho người không chuyên trong dưới hai phút.`, category: 'giao-tiep', difficulty: QuestionDifficulty.EASY },
    { prompt: `Nếu sự cố production ảnh hưởng đến dự án ${focus}, bạn sẽ điều tra và cập nhật tiến độ ra sao?`, category: 'xu-ly-su-co', difficulty: QuestionDifficulty.HARD },
    { prompt: `Bạn cần học thêm điều gì để mạnh hơn về ${focus}, và bạn sẽ luyện tập như thế nào?`, category: 'phat-trien', difficulty: QuestionDifficulty.EASY },
  ] : [
    { prompt: `Using your experience with ${focus}, describe the most important decision you made and defend the trade-off.`, category: 'experience', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Walk through a concrete problem related to ${focus}: what was the context, what did you do, and what changed afterwards?`, category: 'problem-solving', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `How would you improve the reliability, security or maintainability of a project involving ${focus}?`, category: 'architecture', difficulty: QuestionDifficulty.HARD },
    { prompt: `Tell us about a time you received difficult feedback on work similar to “${excerpt}”. What did you change?`, category: 'behavioral', difficulty: QuestionDifficulty.EASY },
    { prompt: `Which measurable outcome would you use to prove that your work on ${focus} was successful?`, category: 'impact', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Explain one technical idea from your background in ${focus} to a non-technical stakeholder in under two minutes.`, category: 'communication', difficulty: QuestionDifficulty.EASY },
    { prompt: `If a production issue affected your ${focus} project, how would you investigate it and communicate progress?`, category: 'incident-management', difficulty: QuestionDifficulty.HARD },
    { prompt: `What would you learn next to become stronger in ${focus}, and how would you practice it?`, category: 'growth', difficulty: QuestionDifficulty.EASY },
  ];
  const presentationTemplates: GeneratedQuestion[] = language === 'vi' ? [
    { prompt: `Hãy mở đầu bài thuyết trình về ${focus} bằng một giá trị rõ ràng dành cho người nghe.`, category: 'mo-dau', difficulty: QuestionDifficulty.EASY },
    { prompt: `Giải thích ý tưởng cốt lõi của ${focus} bằng một ví dụ cụ thể và một điểm tựa trực quan.`, category: 'ke-chuyen', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Trình bày một đánh đổi khó trong ${focus} và bảo vệ đề xuất của bạn trước khán giả không chuyên.`, category: 'ro-rang', difficulty: QuestionDifficulty.HARD },
    { prompt: `Chuyển từ vấn đề sang giải pháp của ${focus} trong dưới 30 giây.`, category: 'cau-truc', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Kết thúc bài thuyết trình ${focus} bằng một thông điệp đáng nhớ và một hành động tiếp theo cụ thể.`, category: 'ket-thuc', difficulty: QuestionDifficulty.EASY },
    { prompt: `Trả lời một câu hỏi hoài nghi về ${focus} một cách ngắn gọn, bình tĩnh và dựa trên bằng chứng.`, category: 'hoi-dap', difficulty: QuestionDifficulty.HARD },
  ] : [
    { prompt: `Open a presentation about ${focus} with a clear value proposition for the audience.`, category: 'opening', difficulty: QuestionDifficulty.EASY },
    { prompt: `Explain the core idea of ${focus} with one concrete example and one visual anchor.`, category: 'storytelling', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Present a difficult trade-off in ${focus} and defend your recommendation to a non-technical audience.`, category: 'clarity', difficulty: QuestionDifficulty.HARD },
    { prompt: `Transition from the problem to your proposed solution for ${focus} in under 30 seconds.`, category: 'structure', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Close your ${focus} presentation with a memorable takeaway and a specific next action.`, category: 'closing', difficulty: QuestionDifficulty.EASY },
    { prompt: `Answer a skeptical audience question about ${focus} while staying concise, calm and evidence-based.`, category: 'q-and-a', difficulty: QuestionDifficulty.HARD },
  ];
  const templates = mode === PracticeMode.PRESENTATION ? presentationTemplates : interviewTemplates;
  const safeCount = Math.min(Math.max(count, 1), 50);
  return generatedQuestionsSchema.parse(Array.from({ length: safeCount }, (_, index) => {
    const template = templates[index % templates.length];
    return index < templates.length ? template : {
      ...template,
      prompt: `${template.prompt} Include a specific example from your own background.`,
    };
  }));
}

export async function generateQuestions(context: string, count: number, mode: PracticeMode = PracticeMode.INTERVIEW, language = 'en'): Promise<QuestionGenerationResult> {
  const normalizedLanguage = normalizeQuestionLanguage(language);
  const provider = process.env.AI_PROVIDER ?? 'local-v1';
  if (provider === 'json-http') {
    const remote = await callJsonAi('question-generation', { context: context.slice(0, 12000), count, mode, language: normalizedLanguage });
    const questions = generatedQuestionsSchema.parse(remote.result.questions);
    return { questions, provider, model: remote.model, promptVersion: `${mode === PracticeMode.PRESENTATION ? 'presentation' : 'question'}-generation.v2.${normalizedLanguage}`, inputTokens: remote.inputTokens, outputTokens: remote.outputTokens, estimatedCostMicros: remote.estimatedCostMicros };
  }
  if (provider !== 'local-v1' && provider !== 'stub-for-contract-tests') throw new Error(`AI_PROVIDER_NOT_CONFIGURED:${provider}`);
  if (provider === 'local-v1') {
    const questions = buildLocalQuestions(context, count, mode, normalizedLanguage);
    return { questions, provider, model: 'local-question-coach.v1', promptVersion: mode === PracticeMode.PRESENTATION ? `presentation-generation.v2.${normalizedLanguage}` : `question-generation.v2.${normalizedLanguage}`, inputTokens: Math.ceil(context.length / 4), outputTokens: questions.reduce((total, question) => total + Math.ceil(question.prompt.length / 4), 0), estimatedCostMicros: 0 };
  }

  const excerpt = context.replace(/\s+/g, ' ').trim().slice(0, 180);
  const interviewTemplates: GeneratedQuestion[] = [
    { prompt: `Based on this candidate context, describe one technical decision you would defend: "${excerpt}"`, category: 'experience', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: 'Walk through how you would investigate a production failure and communicate the result.', category: 'problem-solving', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: 'Describe a trade-off you made in a recent project and what you would change now.', category: 'behavioral', difficulty: QuestionDifficulty.EASY },
    { prompt: 'How would you design an API that remains reliable when a downstream dependency is slow?', category: 'architecture', difficulty: QuestionDifficulty.HARD },
    { prompt: 'What signals would you monitor to know whether an interview-ready system is healthy?', category: 'observability', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: 'Explain how you would test a background job that can retry safely.', category: 'testing', difficulty: QuestionDifficulty.HARD },
    { prompt: 'Tell us about a time you received difficult feedback and how you acted on it.', category: 'communication', difficulty: QuestionDifficulty.EASY },
    { prompt: 'How do you prioritize work when requirements are incomplete?', category: 'execution', difficulty: QuestionDifficulty.EASY },
    { prompt: 'What boundary would you put between a client application and a scoring service?', category: 'architecture', difficulty: QuestionDifficulty.HARD },
    { prompt: 'How would you protect sensitive candidate data in logs and analytics?', category: 'security', difficulty: QuestionDifficulty.HARD },
  ];
  const presentationTemplates: GeneratedQuestion[] = [
    { prompt: 'Open your presentation with a clear one-sentence value proposition for the audience.', category: 'opening', difficulty: QuestionDifficulty.EASY },
    { prompt: 'Explain the main idea of your presentation using one concrete example and one visual anchor.', category: 'storytelling', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: 'Present a difficult trade-off from your project and defend your decision to a non-technical audience.', category: 'clarity', difficulty: QuestionDifficulty.HARD },
    { prompt: 'Transition from your problem statement to your proposed solution in under 30 seconds.', category: 'structure', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: 'Close the presentation with a memorable takeaway and a specific next action for the audience.', category: 'closing', difficulty: QuestionDifficulty.EASY },
    { prompt: 'Answer a skeptical audience question while staying concise, calm and evidence-based.', category: 'q-and-a', difficulty: QuestionDifficulty.HARD },
  ];
  const templates = mode === PracticeMode.PRESENTATION ? presentationTemplates : interviewTemplates;
  const questions = generatedQuestionsSchema.parse(templates.slice(0, Math.min(Math.max(count, 1), templates.length)));
  return { questions, provider, model: 'contract-stub-v1', promptVersion: mode === PracticeMode.PRESENTATION ? 'presentation-generation.v1' : 'question-generation.v1', inputTokens: Math.ceil(context.length / 4), outputTokens: questions.reduce((total, question) => total + Math.ceil(question.prompt.length / 4), 0), estimatedCostMicros: 0 };
}
