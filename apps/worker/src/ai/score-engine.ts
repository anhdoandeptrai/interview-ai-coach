export type ScoreDimension = {
  key: 'coverage' | 'specificity' | 'structure' | 'clarity' | 'concision';
  label: string;
  score: number;
  weight: number;
  evidence: string;
};

export const SCORE_VERSION = 'rubric.v1';

type Answer = { prompt: string; response: string };
export type ScoreLanguage = 'en' | 'vi';

export function normalizeScoreLanguage(language?: string): ScoreLanguage {
  return language?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

type EvaluationCopy = {
  dimensions: Record<ScoreDimension['key'], { label: string; evidence: string }>;
  allAnswered: string;
  incomplete: string;
  strength: (label: string) => string;
  improvement: (label: string, evidence: string) => string;
  defaultImprovement: string;
};

const evaluationCopy: Record<ScoreLanguage, EvaluationCopy> = {
  en: {
    dimensions: {
      coverage: { label: 'Coverage', evidence: 'Prompts answered' },
      specificity: { label: 'Specificity & evidence', evidence: 'Concrete context, actions and measurable outcomes' },
      structure: { label: 'Structure', evidence: 'Logical sequencing and interview-ready narrative' },
      clarity: { label: 'Clarity', evidence: 'Readable sentence length and limited filler language' },
      concision: { label: 'Concision', evidence: 'Enough detail without an overly long response' },
    },
    allAnswered: 'All prompts have an answer. Your score combines coverage, evidence, structure, clarity and concision.',
    incomplete: 'Answer every prompt to improve coverage and make the score more reliable.',
    strength: (label) => `${label} is a relative strength.`,
    improvement: (label, evidence) => `Improve ${label.toLowerCase()}: ${evidence.toLowerCase()}.`,
    defaultImprovement: 'Add a concrete result or measurable impact to each answer.',
  },
  vi: {
    dimensions: {
      coverage: { label: 'Mức độ trả lời', evidence: 'Số câu hỏi đã trả lời' },
      specificity: { label: 'Tính cụ thể và bằng chứng', evidence: 'Bối cảnh, hành động và kết quả có thể đo lường' },
      structure: { label: 'Cấu trúc', evidence: 'Trình tự logic và mạch kể chuyện phù hợp phỏng vấn' },
      clarity: { label: 'Độ rõ ràng', evidence: 'Độ dài câu dễ hiểu và hạn chế từ đệm' },
      concision: { label: 'Tính cô đọng', evidence: 'Đủ chi tiết nhưng không dài dòng' },
    },
    allAnswered: 'Bạn đã trả lời đầy đủ. Điểm số kết hợp mức độ trả lời, bằng chứng, cấu trúc, độ rõ ràng và tính cô đọng.',
    incomplete: 'Hãy trả lời mọi câu hỏi để cải thiện mức độ bao phủ và tăng độ tin cậy của điểm số.',
    strength: (label) => `${label} đang là một điểm mạnh tương đối.`,
    improvement: (label, evidence) => `Cải thiện ${label.toLowerCase()}: ${evidence.toLowerCase()}.`,
    defaultImprovement: 'Bổ sung kết quả cụ thể hoặc tác động có thể đo lường cho mỗi câu trả lời.',
  },
};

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
    const fillerPenalty = Math.min(25, countMatches(response, /\b(um|uh|like|maybe|sort of|kind of)\b/gi) * 5 + countMatches(response, /(?:^|[\s,.;!?])(ừm|ờ|à|kiểu như|như là|vâng|ừ)(?=$|[\s,.;!?])/giu) * 5);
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

export function buildScoreBreakdown(answers: Answer[], language: string = 'en'): ScoreDimension[] {
  const copy = evaluationCopy[normalizeScoreLanguage(language)];
  const answered = answers.filter((answer) => answer.response.trim().length > 0).length;
  const coverage = answers.length ? (answered / answers.length) * 100 : 0;
  return [
    { key: 'coverage', ...copy.dimensions.coverage, score: clamp(coverage), weight: 30, evidence: `${answered}/${answers.length} ${copy.dimensions.coverage.evidence.toLowerCase()}` },
    { key: 'specificity', ...copy.dimensions.specificity, score: clamp(scoreSpecificity(answers)), weight: 25 },
    { key: 'structure', ...copy.dimensions.structure, score: clamp(scoreStructure(answers)), weight: 20 },
    { key: 'clarity', ...copy.dimensions.clarity, score: clamp(scoreClarity(answers)), weight: 15 },
    { key: 'concision', ...copy.dimensions.concision, score: clamp(scoreConcision(answers)), weight: 10 },
  ];
}

export function calculateWeightedScore(breakdown: ScoreDimension[]) {
  return clamp(breakdown.reduce((total, dimension) => total + (dimension.score * dimension.weight) / 100, 0));
}

export function buildDeterministicEvaluation(answers: Answer[], language: string = 'en') {
  const copy = evaluationCopy[normalizeScoreLanguage(language)];
  const breakdown = buildScoreBreakdown(answers, language);
  const score = calculateWeightedScore(breakdown);
  const answered = answers.filter((answer) => answer.response.trim().length > 0).length;
  const strengths = breakdown.filter((dimension) => dimension.score >= 70).slice(0, 3).map((dimension) => copy.strength(dimension.label));
  const improvements = breakdown.filter((dimension) => dimension.score < 70).slice(0, 3).map((dimension) => copy.improvement(dimension.label, dimension.evidence));
  return {
    score,
    scoreVersion: SCORE_VERSION,
    breakdown,
    summary: answered === answers.length ? copy.allAnswered : copy.incomplete,
    strengths,
    improvements: improvements.length ? improvements : [copy.defaultImprovement],
  };
}
