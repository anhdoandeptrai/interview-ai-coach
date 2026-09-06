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

export async function generateQuestions(context: string, count: number, mode: PracticeMode = PracticeMode.INTERVIEW): Promise<QuestionGenerationResult> {
  const provider = process.env.AI_PROVIDER;
  if (provider === 'json-http') {
    const remote = await callJsonAi('question-generation', { context: context.slice(0, 12000), count, mode });
    const questions = generatedQuestionsSchema.parse(remote.result.questions);
    return { questions, provider, model: remote.model, promptVersion: 'question-generation.v1', inputTokens: remote.inputTokens, outputTokens: remote.outputTokens, estimatedCostMicros: remote.estimatedCostMicros };
  }
  if (provider !== 'stub-for-contract-tests') throw new Error(`AI_PROVIDER_NOT_CONFIGURED:${provider ?? 'unset'}`);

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
