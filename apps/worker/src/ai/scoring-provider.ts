import { buildDeterministicEvaluation, type ScoreDimension, SCORE_VERSION } from './score-engine';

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
  score(answers: ScoringAnswer[], language?: string): ScoringOutput;
}

export class RubricScoringProvider implements ScoringProvider {
  readonly name = 'rubric';
  readonly version = SCORE_VERSION;

  score(answers: ScoringAnswer[], language = 'en') {
    return buildDeterministicEvaluation(answers, language);
  }
}

export const rubricScoringProvider = new RubricScoringProvider();
