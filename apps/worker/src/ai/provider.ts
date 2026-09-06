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

function buildLocalQuestions(context: string, count: number, mode: PracticeMode): GeneratedQuestion[] {
  const topics = extractTopics(context);
  const focus = topics.length ? topics.slice(0, 3).join(', ') : 'your experience and projects';
  const excerpt = context.replace(/\s+/g, ' ').trim().slice(0, 220);
  const interviewTemplates: GeneratedQuestion[] = [
    { prompt: `Using your experience with ${focus}, describe the most important decision you made and defend the trade-off.`, category: 'experience', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Walk through a concrete problem related to ${focus}: what was the context, what did you do, and what changed afterwards?`, category: 'problem-solving', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `How would you improve the reliability, security or maintainability of a project involving ${focus}?`, category: 'architecture', difficulty: QuestionDifficulty.HARD },
    { prompt: `Tell us about a time you received difficult feedback on work similar to “${excerpt}”. What did you change?`, category: 'behavioral', difficulty: QuestionDifficulty.EASY },
    { prompt: `Which measurable outcome would you use to prove that your work on ${focus} was successful?`, category: 'impact', difficulty: QuestionDifficulty.MEDIUM },
    { prompt: `Explain one technical idea from your background in ${focus} to a non-technical stakeholder in under two minutes.`, category: 'communication', difficulty: QuestionDifficulty.EASY },
    { prompt: `If a production issue affected your ${focus} project, how would you investigate it and communicate progress?`, category: 'incident-management', difficulty: QuestionDifficulty.HARD },
    { prompt: `What would you learn next to become stronger in ${focus}, and how would you practice it?`, category: 'growth', difficulty: QuestionDifficulty.EASY },
  ];
  const presentationTemplates: GeneratedQuestion[] = [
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

export async function generateQuestions(context: string, count: number, mode: PracticeMode = PracticeMode.INTERVIEW): Promise<QuestionGenerationResult> {
  const provider = process.env.AI_PROVIDER ?? 'local-v1';
  if (provider === 'json-http') {
    const remote = await callJsonAi('question-generation', { context: context.slice(0, 12000), count, mode });
    const questions = generatedQuestionsSchema.parse(remote.result.questions);
    return { questions, provider, model: remote.model, promptVersion: 'question-generation.v1', inputTokens: remote.inputTokens, outputTokens: remote.outputTokens, estimatedCostMicros: remote.estimatedCostMicros };
  }
  if (provider !== 'local-v1' && provider !== 'stub-for-contract-tests') throw new Error(`AI_PROVIDER_NOT_CONFIGURED:${provider}`);
  if (provider === 'local-v1') {
    const questions = buildLocalQuestions(context, count, mode);
    return { questions, provider, model: 'local-question-coach.v1', promptVersion: mode === PracticeMode.PRESENTATION ? 'presentation-generation.v2' : 'question-generation.v2', inputTokens: Math.ceil(context.length / 4), outputTokens: questions.reduce((total, question) => total + Math.ceil(question.prompt.length / 4), 0), estimatedCostMicros: 0 };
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
