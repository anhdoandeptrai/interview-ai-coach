import { buildDeterministicEvaluation, buildMultimodalEvaluation, type CoachingSummary, type ScoreDimension, SCORE_VERSION, type PracticeMode } from './score-engine';

export type ScoringAnswer = { prompt: string; response: string };
export type ScoringOutput = {
  score: number;
  scoreVersion: string;
  breakdown: ScoreDimension[];
  summary: string;
  strengths: string[];
  improvements: string[];
};

/**
 * Stable seam for the future learned model. A trained voice/vision/content
 * ensemble must implement this contract and keep the same evidence fields.
 */
export interface ScoringProvider {
  readonly name: string;
  readonly version: string;
  score(answers: ScoringAnswer[], language?: string, mode?: PracticeMode, coachingSummary?: CoachingSummary): ScoringOutput;
}

export class RubricScoringProvider implements ScoringProvider {
  readonly name = 'rubric';
  readonly version = SCORE_VERSION;

  score(answers: ScoringAnswer[], language = 'en', mode: PracticeMode = 'INTERVIEW', coachingSummary?: CoachingSummary) {
    return coachingSummary
      ? buildMultimodalEvaluation(answers, coachingSummary, mode, language)
      : buildDeterministicEvaluation(answers, language, mode);
  }
}

export const rubricScoringProvider = new RubricScoringProvider();
