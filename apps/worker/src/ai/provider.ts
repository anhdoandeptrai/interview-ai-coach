import { z } from 'zod';
import { PracticeMode, QuestionDifficulty } from '@prisma/client';
import { callGeminiJson, minimizePersonalData } from '@interview/ai-provider';
import { callJsonAi } from './http-provider';

export const generatedQuestionSchema = z.object({
  prompt: z.string().min(5).max(1000),
  category: z.string().min(2).max(80),
  difficulty: z.nativeEnum(QuestionDifficulty),
  sourcePage: z.number().int().min(1).optional(),
  sourceSection: z.string().min(1).max(120).optional(),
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
  estimatedCostMicros: number | null;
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

type SourcePage = { page: number; text: string };

function findRelevantPage(topics: string[], sourcePages: SourcePage[] = []) {
  let bestPage: number | undefined;
  let bestScore = 0;
  for (const source of sourcePages) {
    const pageText = source.text.toLocaleLowerCase();
    const score = topics.reduce((total, topic) => total + (pageText.includes(topic.toLocaleLowerCase()) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      bestPage = source.page;
    }
  }
  return bestPage;
}

function buildLocalQuestions(context: string, count: number, mode: PracticeMode, language = 'en', sourcePages: SourcePage[] = []): GeneratedQuestion[] {
  const topics = extractTopics(context);
  const focus = topics.length ? topics.slice(0, 3).join(', ') : 'your experience and projects';
  const interviewTemplates: GeneratedQuestion[] = language === 'vi' ? [
    { prompt: `Dựa trên kinh nghiệm của bạn với ${focus}, hãy mô tả quyết định quan trọng nhất và bảo vệ đánh đổi bạn đã chọn.`, category: 'kinh-nghiem', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Hãy trình bày một vấn đề cụ thể liên quan đến ${focus}: bối cảnh, hành động và kết quả thay đổi như thế nào?`, category: 'giai-quyet-van-de', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Bạn sẽ cải thiện độ tin cậy, bảo mật hoặc khả năng bảo trì của dự án ${focus} như thế nào?`, category: 'kien-truc', difficulty: QuestionDifficulty.HARD },
    { prompt: `Hãy kể về một phản hồi khó tiếp nhận trong công việc liên quan đến ${focus}. Bạn đã thay đổi điều gì?`, category: 'hanh-vi', difficulty: QuestionDifficulty.EASY },
    { prompt: `Chỉ số nào chứng minh rằng công việc của bạn với ${focus} đã thành công?`, category: 'tac-dong', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Hãy giải thích một ý tưởng kỹ thuật trong ${focus} cho người không chuyên trong dưới hai phút.`, category: 'giao-tiep', difficulty: QuestionDifficulty.EASY },
    { prompt: `Nếu sự cố production ảnh hưởng đến dự án ${focus}, bạn sẽ điều tra và cập nhật tiến độ ra sao?`, category: 'xu-ly-su-co', difficulty: QuestionDifficulty.HARD },
    { prompt: `Bạn cần học thêm điều gì để mạnh hơn về ${focus}, và bạn sẽ luyện tập như thế nào?`, category: 'phat-trien', difficulty: QuestionDifficulty.EASY },
    { prompt: `Hãy nêu một giả định trong ${focus} có thể sai và cách bạn kiểm chứng nó trước khi quyết định.`, category: 'kiem-chung-gia-dinh', difficulty: QuestionDifficulty.HARD },
    { prompt: `Khi phối hợp với nhóm về ${focus}, bạn sẽ xử lý bất đồng giữa tốc độ và chất lượng ra sao?`, category: 'phoi-hop', difficulty: QuestionDifficulty.MEDIUM },
  ] : [
    { prompt: `Using your experience with ${focus}, describe the most important decision you made and defend the trade-off.`, category: 'experience', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Walk through a concrete problem related to ${focus}: what was the context, what did you do, and what changed afterwards?`, category: 'problem-solving', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `How would you improve the reliability, security or maintainability of a project involving ${focus}?`, category: 'architecture', difficulty: QuestionDifficulty.HARD },
    { prompt: `Tell us about difficult feedback you received on work related to ${focus}. What did you change?`, category: 'behavioral', difficulty: QuestionDifficulty.EASY },
    { prompt: `Which measurable outcome would you use to prove that your work on ${focus} was successful?`, category: 'impact', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Explain one technical idea from your background in ${focus} to a non-technical stakeholder in under two minutes.`, category: 'communication', difficulty: QuestionDifficulty.EASY },
    { prompt: `If a production issue affected your ${focus} project, how would you investigate it and communicate progress?`, category: 'incident-management', difficulty: QuestionDifficulty.HARD },
    { prompt: `What would you learn next to become stronger in ${focus}, and how would you practice it?`, category: 'growth', difficulty: QuestionDifficulty.EASY },
    { prompt: `Name an assumption about ${focus} that could be wrong and explain how you would validate it.`, category: 'assumptions', difficulty: QuestionDifficulty.HARD },
    { prompt: `How would you handle a team disagreement about speed versus quality on ${focus}?`, category: 'collaboration', difficulty: QuestionDifficulty.MEDIUM },
  ];
  const presentationTemplates: GeneratedQuestion[] = language === 'vi' ? [
    { prompt: `Hãy mở đầu bài thuyết trình về ${focus} bằng một giá trị rõ ràng dành cho người nghe.`, category: 'mo-dau', difficulty: QuestionDifficulty.EASY },
    { prompt: `Giải thích ý tưởng cốt lõi của ${focus} bằng một ví dụ cụ thể và một điểm tựa trực quan.`, category: 'ke-chuyen', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Trình bày một đánh đổi khó trong ${focus} và bảo vệ đề xuất của bạn trước khán giả không chuyên.`, category: 'ro-rang', difficulty: QuestionDifficulty.HARD },
    { prompt: `Chuyển từ vấn đề sang giải pháp của ${focus} trong dưới 30 giây.`, category: 'cau-truc', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Kết thúc bài thuyết trình ${focus} bằng một thông điệp đáng nhớ và một hành động tiếp theo cụ thể.`, category: 'ket-thuc', difficulty: QuestionDifficulty.EASY },
    { prompt: `Trả lời một câu hỏi hoài nghi về ${focus} một cách ngắn gọn, bình tĩnh và dựa trên bằng chứng.`, category: 'hoi-dap', difficulty: QuestionDifficulty.HARD },
    { prompt: `Nêu một luận điểm chính trong ${focus}, bằng chứng hỗ trợ và điều khán giả nên nhớ sau buổi nói.`, category: 'luan-diem', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Nếu người nghe chưa biết gì về ${focus}, bạn sẽ sắp xếp ba ý chính theo thứ tự nào và vì sao?`, category: 'sap-xep-noi-dung', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Hãy chuyển một số liệu hoặc chi tiết trong ${focus} thành cách giải thích dễ hiểu với khán giả.`, category: 'giai-thich-du-lieu', difficulty: QuestionDifficulty.EASY },
    { prompt: `Khi bị gián đoạn giữa bài nói về ${focus}, bạn sẽ nối lại mạch trình bày như thế nào?`, category: 'xu-ly-gian-doan', difficulty: QuestionDifficulty.HARD },
  ] : [
    { prompt: `Open a presentation about ${focus} with a clear value proposition for the audience.`, category: 'opening', difficulty: QuestionDifficulty.EASY },
    { prompt: `Explain the core idea of ${focus} with one concrete example and one visual anchor.`, category: 'storytelling', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Present a difficult trade-off in ${focus} and defend your recommendation to a non-technical audience.`, category: 'clarity', difficulty: QuestionDifficulty.HARD },
    { prompt: `Transition from the problem to your proposed solution for ${focus} in under 30 seconds.`, category: 'structure', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Close your ${focus} presentation with a memorable takeaway and a specific next action.`, category: 'closing', difficulty: QuestionDifficulty.EASY },
    { prompt: `Answer a skeptical audience question about ${focus} while staying concise, calm and evidence-based.`, category: 'q-and-a', difficulty: QuestionDifficulty.HARD },
    { prompt: `State a central claim about ${focus}, the evidence behind it and what the audience should remember.`, category: 'central-claim', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `For an audience new to ${focus}, what three points would you present and in what order?`, category: 'narrative', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Turn one statistic or detail from ${focus} into an explanation an audience can quickly understand.`, category: 'data-storytelling', difficulty: QuestionDifficulty.EASY },
    { prompt: `If someone interrupts your ${focus} presentation, how would you answer and return to your main point?`, category: 'handling-interruptions', difficulty: QuestionDifficulty.HARD },
  ];
  const templates = mode === PracticeMode.PRESENTATION ? presentationTemplates : interviewTemplates;
  const safeCount = Math.min(Math.max(count, 1), 50);
  return generatedQuestionsSchema.parse(Array.from({ length: safeCount }, (_, index) => {
    const template = templates[index % templates.length];
    const question = index < templates.length ? template : {
      ...template,
      prompt: language === 'vi'
        ? `${template.prompt} Hãy bổ sung một ví dụ cụ thể từ tài liệu của bạn.`
        : `${template.prompt} Include a specific example from your background.`,
    };
    const sourcePage = findRelevantPage(topics, sourcePages);
    return sourcePage == null ? question : { ...question, sourcePage };
  }));
}

export async function generateQuestions(context: string, count: number, mode: PracticeMode = PracticeMode.INTERVIEW, language = 'en', options: { useGemini?: boolean; knownNames?: string[]; sourcePages?: SourcePage[] } = {}): Promise<QuestionGenerationResult> {
  const normalizedLanguage = normalizeQuestionLanguage(language);
  const provider = process.env.AI_PROVIDER ?? 'local-v1';
  if (options.useGemini && provider === 'gemini') {
    const safeContext = minimizePersonalData(context, options.knownNames);
    const safePages = (options.sourcePages ?? []).map(({ page, text }) => ({
      page,
      text: minimizePersonalData(text, options.knownNames).slice(0, 3000),
    }));
    const isPresentation = mode === PracticeMode.PRESENTATION;
    const contextLabel = isPresentation ? 'Presentation or slide text' : 'CV context';
    const taskInstruction = isPresentation
      ? 'Create practice prompts grounded in the supplied presentation. Cover the main claim, audience value, evidence, narrative transitions, closing and likely Q&A. Set sourcePage only when that exact page supports the prompt; never assign pages by question order.'
      : 'Personalize questions to the candidate work history without inventing facts. Do not include personal contact details or names.';
    const gemini = await callGeminiJson({
      schema: {
        type: 'OBJECT',
        properties: {
          questions: {
            type: 'ARRAY',
            minItems: Math.min(Math.max(count, 1), 50),
            maxItems: Math.min(Math.max(count, 1), 50),
            items: {
              type: 'OBJECT',
              properties: {
                prompt: { type: 'STRING' },
                category: { type: 'STRING' },
                difficulty: { type: 'STRING', enum: ['EASY', 'MEDIUM', 'HARD'] },
                sourcePage: { type: 'INTEGER' },
                sourceSection: { type: 'STRING' },
              },
              required: ['prompt', 'category', 'difficulty'],
            },
          },
        },
        required: ['questions'],
      },
      parse: (value) => z.object({ questions: generatedQuestionsSchema }).parse(value),
      prompt: [
        `Create ${Math.min(Math.max(count, 1), 50)} useful ${isPresentation ? 'presentation practice' : 'interview practice'} questions in ${normalizedLanguage === 'vi' ? 'Vietnamese' : 'English'}.`,
        `${taskInstruction} Return a balanced mix of difficulty and concise questions.`,
        safePages.length
          ? `${contextLabel} with page numbers:\n${safePages.map((item) => `[Page ${item.page}]\n${item.text}`).join('\n\n').slice(0, 16000)}`
          : `${contextLabel}:\n${safeContext.slice(0, 16000)}`,
      ].join('\n\n'),
    });
    return {
      questions: gemini.value.questions,
      provider: 'gemini',
      model: gemini.model,
      promptVersion: `${mode === PracticeMode.PRESENTATION ? 'presentation' : 'question'}-generation.v3.${normalizedLanguage}`,
      inputTokens: gemini.inputTokens,
      outputTokens: gemini.outputTokens,
      estimatedCostMicros: null,
    };
  }
  const effectiveProvider = provider === 'gemini' ? 'local-v1' : provider;
  if (effectiveProvider === 'json-http') {
    if (!options.useGemini) {
      const questions = buildLocalQuestions(context, count, mode, normalizedLanguage, options.sourcePages);
      return { questions, provider: 'local-v1', model: 'local-question-coach.v1', promptVersion: `${mode === PracticeMode.PRESENTATION ? 'presentation' : 'question'}-generation.v3.${normalizedLanguage}`, inputTokens: Math.ceil(context.length / 4), outputTokens: questions.reduce((total, question) => total + Math.ceil(question.prompt.length / 4), 0), estimatedCostMicros: 0 };
    }
    const safeContext = minimizePersonalData(context, options.knownNames);
    const safePages = (options.sourcePages ?? []).map(({ page, text }) => ({ page, text: minimizePersonalData(text, options.knownNames).slice(0, 3000) }));
    const remote = await callJsonAi('question-generation', {
      context: safeContext.slice(0, 12000), count, mode, language: normalizedLanguage,
      ...(safePages.length ? { sourcePages: safePages } : {}),
    });
    const questions = generatedQuestionsSchema.parse(remote.result.questions);
    return { questions, provider: effectiveProvider, model: remote.model, promptVersion: `${mode === PracticeMode.PRESENTATION ? 'presentation' : 'question'}-generation.v3.${normalizedLanguage}`, inputTokens: remote.inputTokens, outputTokens: remote.outputTokens, estimatedCostMicros: remote.estimatedCostMicros };
  }
  if (effectiveProvider !== 'local-v1' && effectiveProvider !== 'stub-for-contract-tests') throw new Error(`AI_PROVIDER_NOT_CONFIGURED:${effectiveProvider}`);
  if (effectiveProvider === 'local-v1') {
    const questions = buildLocalQuestions(context, count, mode, normalizedLanguage, options.sourcePages);
    return { questions, provider: effectiveProvider, model: 'local-question-coach.v1', promptVersion: mode === PracticeMode.PRESENTATION ? `presentation-generation.v3.${normalizedLanguage}` : `question-generation.v3.${normalizedLanguage}`, inputTokens: Math.ceil(context.length / 4), outputTokens: questions.reduce((total, question) => total + Math.ceil(question.prompt.length / 4), 0), estimatedCostMicros: 0 };
  }

  const questions = buildLocalQuestions(context, count, mode, normalizedLanguage, options.sourcePages);
  return { questions, provider, model: 'contract-stub-v1', promptVersion: mode === PracticeMode.PRESENTATION ? 'presentation-generation.v1' : 'question-generation.v1', inputTokens: Math.ceil(context.length / 4), outputTokens: questions.reduce((total, question) => total + Math.ceil(question.prompt.length / 4), 0), estimatedCostMicros: 0 };
}
