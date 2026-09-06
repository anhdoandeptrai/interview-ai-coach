export type ScoreDimension = {
  key: 'coverage' | 'specificity' | 'structure' | 'clarity' | 'concision';
  label: string;
  score: number;
  weight: number;
  evidence: string;
};

export const SCORE_VERSION = 'rubric.v1';

type Answer = { prompt: string; response: string };

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
const countMatches = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

function scoreSpecificity(answers: Answer[]) {
  if (!answers.length) return 0;
  return answers.reduce((total, answer) => {
    const response = answer.response.trim();
    if (!response) return total;
    const hasEvidence = /(for example|example|e\.g\.|result|impact|increased|reduced|achieved|measurable|kết quả|tác động|tăng|giảm|đạt|đo lường|%|\d+)/i.test(response);
    const hasContext = /(when|while|because|challenge|problem|situation|task|bối cảnh|thách thức|vấn đề|tình huống|nhiệm vụ)/i.test(response);
    const hasAction = /(i|we|tôi|mình|chúng tôi)\s+(built|created|designed|led|implemented|improved|handled|measured|delivered|learned|xây dựng|thiết kế|triển khai|cải thiện|đo lường|dẫn dắt)/i.test(response);
    return total + (hasEvidence ? 45 : 0) + (hasContext ? 25 : 0) + (hasAction ? 30 : 0);
  }, 0) / answers.length;
}

function scoreStructure(answers: Answer[]) {
  if (!answers.length) return 0;
  return answers.reduce((total, answer) => {
    const response = answer.response.trim();
    if (!response) return total;
    const paragraphs = response.split(/\n{2,}/).filter(Boolean).length;
    const sentences = countMatches(response, /[.!?](?:\s|$)/g);
    const hasSequence = /(first|then|next|finally|situation|task|action|result|đầu tiên|sau đó|tiếp theo|cuối cùng|bối cảnh|hành động|kết quả)/i.test(response);
    return total + clamp((paragraphs > 1 ? 25 : 10) + Math.min(sentences, 5) * 10 + (hasSequence ? 25 : 0));
  }, 0) / answers.length;
}

function scoreClarity(answers: Answer[]) {
  if (!answers.length) return 0;
  return answers.reduce((total, answer) => {
    const response = answer.response.trim();
    if (!response) return total;
    const words = response.split(/\s+/).filter(Boolean).length;
    const sentences = Math.max(1, countMatches(response, /[.!?](?:\s|$)/g));
    const averageSentenceLength = words / sentences;
    const sentenceScore = averageSentenceLength >= 8 && averageSentenceLength <= 28 ? 70 : 40;
    const fillerPenalty = Math.min(25, countMatches(response, /\b(um|uh|like|maybe|sort of|kind of)\b/gi) * 5);
    return total + clamp(sentenceScore - fillerPenalty);
  }, 0) / answers.length;
}

function scoreConcision(answers: Answer[]) {
  if (!answers.length) return 0;
  return answers.reduce((total, answer) => {
    const length = answer.response.trim().length;
    if (!length) return total;
    if (length < 80) return total + 45;
    if (length <= 1200) return total + 100;
    return total + 65;
  }, 0) / answers.length;
}

export function buildScoreBreakdown(answers: Answer[]): ScoreDimension[] {
  const answered = answers.filter((answer) => answer.response.trim().length > 0).length;
  const coverage = answers.length ? (answered / answers.length) * 100 : 0;
  return [
    { key: 'coverage', label: 'Coverage', score: clamp(coverage), weight: 30, evidence: `${answered}/${answers.length} prompts answered` },
    { key: 'specificity', label: 'Specificity & evidence', score: clamp(scoreSpecificity(answers)), weight: 25, evidence: 'Concrete context, actions and measurable outcomes' },
    { key: 'structure', label: 'Structure', score: clamp(scoreStructure(answers)), weight: 20, evidence: 'Logical sequencing and interview-ready narrative' },
    { key: 'clarity', label: 'Clarity', score: clamp(scoreClarity(answers)), weight: 15, evidence: 'Readable sentence length and limited filler language' },
    { key: 'concision', label: 'Concision', score: clamp(scoreConcision(answers)), weight: 10, evidence: 'Enough detail without an overly long response' },
  ];
}

export function calculateWeightedScore(breakdown: ScoreDimension[]) {
  return clamp(breakdown.reduce((total, dimension) => total + (dimension.score * dimension.weight) / 100, 0));
}

export function buildDeterministicEvaluation(answers: Answer[]) {
  const breakdown = buildScoreBreakdown(answers);
  const score = calculateWeightedScore(breakdown);
  const answered = answers.filter((answer) => answer.response.trim().length > 0).length;
  const strengths = breakdown.filter((dimension) => dimension.score >= 70).slice(0, 3).map((dimension) => `${dimension.label} is a relative strength.`);
  const improvements = breakdown.filter((dimension) => dimension.score < 70).slice(0, 3).map((dimension) => `Improve ${dimension.label.toLowerCase()}: ${dimension.evidence.toLowerCase()}.`);
  return {
    score,
    scoreVersion: SCORE_VERSION,
    breakdown,
    summary: answered === answers.length
      ? 'All prompts have an answer. Your score combines coverage, evidence, structure, clarity and concision.'
      : 'Answer every prompt to improve coverage and make the score more reliable.',
    strengths,
    improvements: improvements.length ? improvements : ['Add a concrete result or measurable impact to each answer.'],
  };
}
