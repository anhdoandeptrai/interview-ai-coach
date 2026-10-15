export type ScoreDimension = {
  key: string;
  label: string;
  score: number;
  weight: number;
  evidence: string;
};

export const SCORE_VERSION = 'rubric.v1';
const PRESENTATION_SCORE_VERSION = 'rubric.presentation.v1';

type Answer = { prompt: string; response: string };
export type ScoreLanguage = 'en' | 'vi';

export type PracticeMode = 'INTERVIEW' | 'PRESENTATION';
export type ContentAssessment = {
  dimensions?: Partial<Record<'specificity' | 'structure' | 'clarity' | 'concision', { score: number; evidence: string }>>;
  summary?: string;
  strengths?: string[];
  improvements?: string[];
};
export type CoachingSummary = {
  featureSetVersion: string;
  modelVersion: string;
  durationMs: number;
  framesAnalyzed: number;
  confidence: number;
  voice?: { speakingRateWpm?: number | null; pauseRatio?: number | null; fillerRate?: number | null } | null;
  nonVerbal?: { eyeContactRatio?: number | null; headPoseStability?: number | null; expressionRange?: number | null } | null;
  facialExpressions?: {
    distribution: Record<'angry' | 'disgust' | 'fear' | 'happy' | 'sad' | 'surprise' | 'neutral', number>;
    sampleCount: number;
    meanConfidence: number;
    modelVersion: string;
  } | null;
};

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

function scoreSpecificity(answers: Answer[], mode: PracticeMode = 'INTERVIEW') {
  if (!answers.length) return 0;
  return answers.reduce((total, answer) => {
    const response = answer.response.trim();
    if (!response) return total;
    const hasEvidence = /(for example|example|e\.g\.|result|impact|increased|reduced|achieved|measurable|kết quả|tác động|tăng|giảm|đạt|đo lường|%|\d+)/i.test(response);
    if (mode === 'PRESENTATION') {
      const hasAudience = /(audience|listener|stakeholder|khán giả|người nghe|người xem)/i.test(response);
      const hasClaim = /(main point|key message|recommend|therefore|because|luận điểm|thông điệp|đề xuất|vì vậy|do đó|nên)/i.test(response);
      return total + (hasEvidence ? 45 : 0) + (hasAudience ? 25 : 0) + (hasClaim ? 30 : 0);
    }
    const hasContext = /(when|while|because|challenge|problem|situation|task|bối cảnh|thách thức|vấn đề|tình huống|nhiệm vụ)/i.test(response);
    const hasAction = /(i|we|tôi|mình|chúng tôi)\s+(built|created|designed|led|implemented|improved|handled|measured|delivered|learned|xây dựng|thiết kế|triển khai|cải thiện|đo lường|dẫn dắt)/i.test(response);
    return total + (hasEvidence ? 45 : 0) + (hasContext ? 25 : 0) + (hasAction ? 30 : 0);
  }, 0) / answers.length;
}

function scoreStructure(answers: Answer[], mode: PracticeMode = 'INTERVIEW') {
  if (!answers.length) return 0;
  return answers.reduce((total, answer) => {
    const response = answer.response.trim();
    if (!response) return total;
    const paragraphs = response.split(/\n{2,}/).filter(Boolean).length;
    const sentences = countMatches(response, /[.!?](?:\s|$)/g);
    const hasSequence = mode === 'PRESENTATION'
      ? /(first|next|then|however|therefore|finally|in summary|đầu tiên|tiếp theo|tuy nhiên|vì vậy|cuối cùng|tóm lại|chuyển sang)/i.test(response)
      : /(first|then|next|finally|situation|task|action|result|đầu tiên|sau đó|tiếp theo|cuối cùng|bối cảnh|hành động|kết quả)/i.test(response);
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
    const fillerPenalty = Math.min(25, countMatches(response, /\b(um|uh|maybe|sort of|kind of)\b/gi) * 5 + countMatches(response, /(?:^|[\s,.;!?])(ừm|ờ|à|kiểu như|như là|vâng|ừ)(?=$|[\s,.;!?])/giu) * 5);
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

export function buildScoreBreakdown(answers: Answer[], language: string = 'en', assessment?: ContentAssessment, mode: PracticeMode = 'INTERVIEW'): ScoreDimension[] {
  const baseCopy = evaluationCopy[normalizeScoreLanguage(language)];
  const vi = normalizeScoreLanguage(language) === 'vi';
  const copy: EvaluationCopy = mode === 'PRESENTATION' ? {
    ...baseCopy,
    dimensions: {
      ...baseCopy.dimensions,
      specificity: { label: vi ? 'Luận điểm và bằng chứng' : 'Claims and evidence', evidence: vi ? 'Luận điểm rõ, ví dụ hoặc số liệu hỗ trợ và liên hệ với khán giả' : 'Clear claim, supporting examples or data, and audience relevance' },
      structure: { label: vi ? 'Mạch trình bày' : 'Presentation flow', evidence: vi ? 'Trình tự ý, câu chuyển tiếp và phần kết' : 'Sequence of ideas, transitions and closing' },
      clarity: { label: vi ? 'Độ dễ hiểu với khán giả' : 'Audience clarity', evidence: vi ? 'Cách giải thích dễ theo dõi với người nghe' : 'Explanations that are easy for listeners to follow' },
      concision: { label: vi ? 'Tính cô đọng' : 'Concision', evidence: vi ? 'Đủ ý trong thời lượng phù hợp' : 'Enough detail for the available speaking time' },
    },
    allAnswered: vi ? 'Bạn đã trình bày câu trả lời cho mọi phần. Điểm kết hợp nội dung, mạch trình bày và cách truyền đạt.' : 'You addressed every prompt. The score combines content, presentation flow and delivery.',
    incomplete: vi ? 'Hãy trình bày mọi phần để kết quả phản ánh đầy đủ hơn.' : 'Address every prompt for a more complete result.',
    defaultImprovement: vi ? 'Nêu thông điệp chính, hỗ trợ bằng ví dụ và kết thúc bằng điều khán giả cần nhớ.' : 'State the main message, support it with an example and close with a clear takeaway.',
  } : baseCopy;
  const answered = answers.filter((answer) => answer.response.trim().length > 0).length;
  const coverage = answers.length ? (answered / answers.length) * 100 : 0;
  const assessed = (key: 'specificity' | 'structure' | 'clarity' | 'concision', fallback: number, defaultEvidence: string) => ({
    score: assessment?.dimensions?.[key]?.score ?? fallback,
    evidence: assessment?.dimensions?.[key]?.evidence ?? defaultEvidence,
  });
  const specificity = assessed('specificity', scoreSpecificity(answers, mode), copy.dimensions.specificity.evidence);
  const structure = assessed('structure', scoreStructure(answers, mode), copy.dimensions.structure.evidence);
  const clarity = assessed('clarity', scoreClarity(answers), copy.dimensions.clarity.evidence);
  const concision = assessed('concision', scoreConcision(answers), copy.dimensions.concision.evidence);
  return [
    { key: 'coverage', ...copy.dimensions.coverage, score: clamp(coverage), weight: 30, evidence: `${answered}/${answers.length} ${copy.dimensions.coverage.evidence.toLowerCase()}` },
    { key: 'specificity', ...copy.dimensions.specificity, score: clamp(specificity.score), weight: 25, evidence: specificity.evidence },
    { key: 'structure', ...copy.dimensions.structure, score: clamp(structure.score), weight: 20, evidence: structure.evidence },
    { key: 'clarity', ...copy.dimensions.clarity, score: clamp(clarity.score), weight: 15, evidence: clarity.evidence },
    { key: 'concision', ...copy.dimensions.concision, score: clamp(concision.score), weight: 10, evidence: concision.evidence },
  ];
}

export function calculateWeightedScore(breakdown: ScoreDimension[]) {
  return clamp(breakdown.reduce((total, dimension) => total + (dimension.score * dimension.weight) / 100, 0));
}

function calculateWeightedAverage(breakdown: ScoreDimension[]) {
  const totalWeight = breakdown.reduce((total, dimension) => total + dimension.weight, 0);
  if (totalWeight === 0) return null;
  return clamp(breakdown.reduce((total, dimension) => total + dimension.score * dimension.weight, 0) / totalWeight);
}

export function buildDeterministicEvaluation(answers: Answer[], language: string = 'en', mode: PracticeMode = 'INTERVIEW') {
  const baseCopy = evaluationCopy[normalizeScoreLanguage(language)];
  const vi = normalizeScoreLanguage(language) === 'vi';
  const copy = mode === 'PRESENTATION'
    ? { ...baseCopy, allAnswered: vi ? 'Bạn đã trình bày câu trả lời cho mọi phần.' : 'You addressed every prompt.', incomplete: vi ? 'Hãy trình bày mọi phần để kết quả phản ánh đầy đủ hơn.' : 'Address every prompt for a more complete result.', defaultImprovement: vi ? 'Nêu thông điệp chính, hỗ trợ bằng ví dụ và kết thúc bằng điều khán giả cần nhớ.' : 'State the main message, support it with an example and close with a clear takeaway.' }
    : baseCopy;
  const breakdown = buildScoreBreakdown(answers, language, undefined, mode);
  const score = calculateWeightedScore(breakdown);
  const answered = answers.filter((answer) => answer.response.trim().length > 0).length;
  const strengths = breakdown.filter((dimension) => dimension.score >= 70).slice(0, 3).map((dimension) => copy.strength(dimension.label));
  const improvements = breakdown.filter((dimension) => dimension.score < 70).slice(0, 3).map((dimension) => copy.improvement(dimension.label, dimension.evidence));
  return {
    score,
    scoreVersion: mode === 'PRESENTATION' ? PRESENTATION_SCORE_VERSION : SCORE_VERSION,
    breakdown,
    summary: answered === answers.length ? copy.allAnswered : copy.incomplete,
    strengths,
    improvements: improvements.length ? improvements : [copy.defaultImprovement],
  };
}

const deliveryClamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

/**
 * Scores observable expression variation, not whether any one expression is
 * “good” or “bad”. Normalized Shannon entropy makes the seven-class summary a
 * 0..1 range signal compatible with the existing delivery rubric.
 */
export function facialExpressionVariation(summary: CoachingSummary) {
  if (summary.confidence < 0.25) return null;
  const sample = summary.facialExpressions;
  if (!sample || sample.sampleCount < 5 || sample.meanConfidence < 0.55) return null;
  const values = Object.values(sample.distribution);
  if (values.length !== 7 || values.some((value) => !Number.isFinite(value) || value < 0 || value > 1)) return null;
  const total = values.reduce((sum, value) => sum + value, 0);
  if (Math.abs(total - 1) > 0.02) return null;
  const entropy = -values.reduce((sum, value) => sum + (value > 0 ? value * Math.log(value) : 0), 0);
  return Math.max(0, Math.min(1, entropy / Math.log(7)));
}

function rangeScore(value: number | null | undefined, idealMin: number, idealMax: number, hardMin: number, hardMax: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value >= idealMin && value <= idealMax) return 100;
  if (value < idealMin) return deliveryClamp(((value - hardMin) / Math.max(idealMin - hardMin, 1e-6)) * 100);
  return deliveryClamp(((hardMax - value) / Math.max(hardMax - idealMax, 1e-6)) * 100);
}

function buildDeliveryBreakdown(summary: CoachingSummary, language: ScoreLanguage): ScoreDimension[] {
  const vi = language === 'vi';
  const voice = summary.voice ?? {};
  const nonVerbal = summary.confidence >= 0.25 ? summary.nonVerbal ?? {} : {};
  // Vietnamese whitespace tokens are syllables rather than reliably segmented
  // words. Exclude this uncalibrated rate from scoring until tokenization and
  // speech-rate targets are validated for the language.
  const speakingRate = language === 'vi' ? null : rangeScore(voice.speakingRateWpm, 110, 160, 60, 220);
  const pauseRatio = rangeScore(voice.pauseRatio, 0.1, 0.3, 0, 0.8);
  const fillerRate = typeof voice.fillerRate === 'number' ? deliveryClamp((0.2 - voice.fillerRate) / 0.2 * 100) : null;
  const classifierExpressionRange = facialExpressionVariation(summary);
  const expressionRange = summary.featureSetVersion === 'realtime-coaching.v2'
    ? classifierExpressionRange
    : classifierExpressionRange ?? nonVerbal.expressionRange;
  const pauseAndFiller = pauseRatio == null && fillerRate == null
    ? null
    : deliveryClamp(((pauseRatio ?? 0) + (fillerRate ?? 0)) / (pauseRatio == null || fillerRate == null ? 1 : 2));
  const delivery = [
    { key: 'eye-contact', label: vi ? 'Giao tiếp bằng mắt' : 'Eye contact', score: nonVerbal.eyeContactRatio == null ? null : deliveryClamp(nonVerbal.eyeContactRatio * 100), weight: 8, evidence: vi ? 'Tỷ lệ nhìn về phía camera' : 'Estimated camera-facing ratio' },
    { key: 'head-pose', label: vi ? 'Độ ổn định tư thế đầu' : 'Head-pose stability', score: nonVerbal.headPoseStability == null ? null : deliveryClamp(nonVerbal.headPoseStability * 100), weight: 6, evidence: vi ? 'Mức ổn định của hướng đầu' : 'Stability of head direction' },
    { key: 'expression-range', label: vi ? 'Biên độ biểu cảm quan sát được' : 'Observed expression variation', score: expressionRange == null ? null : deliveryClamp(expressionRange * 100), weight: 6, evidence: classifierExpressionRange != null
      ? (vi ? 'Mức đa dạng của các nét mặt quan sát được; không suy diễn cảm xúc bên trong' : 'Variation in visible facial patterns; no inference about inner feelings')
      : (vi ? 'Mức thay đổi biểu cảm quan sát được' : 'Observed expression variation') },
    { key: 'speaking-rate', label: vi ? 'Tốc độ nói' : 'Speaking rate', score: speakingRate, weight: 6, evidence: vi ? 'Tốc độ nói phù hợp để người nghe theo kịp' : 'Speaking rate suitable for the audience' },
    { key: 'pause-fillers', label: vi ? 'Khoảng ngắt và từ đệm' : 'Pauses and fillers', score: pauseAndFiller, weight: 4, evidence: vi ? 'Kiểm soát khoảng ngắt và từ đệm' : 'Control of pauses and filler words' },
  ];
  return delivery.filter((item) => item.score != null).map((item) => ({ ...item, score: item.score as number }));
}

export function buildMultimodalEvaluation(answers: Answer[], summary: CoachingSummary, mode: PracticeMode = 'INTERVIEW', language = 'vi', assessment?: ContentAssessment) {
  const normalizedLanguage = normalizeScoreLanguage(language);
  const content = buildScoreBreakdown(answers, normalizedLanguage, assessment, mode);
  const targetContentWeight = mode === 'PRESENTATION' ? 60 : 70;
  const targetDeliveryWeight = 100 - targetContentWeight;
  const delivery = buildDeliveryBreakdown(summary, normalizedLanguage);
  const usesFacialExpressionSummary = facialExpressionVariation(summary) != null;
  const availableDeliveryWeight = delivery.reduce((total, dimension) => total + dimension.weight, 0);
  // Keep each signal's intended share. Missing camera or voice signals must
  // not cause the remaining signal to be scaled up to the entire delivery share.
  const deliveryWeight = delivery.length
    ? Math.round(targetDeliveryWeight * availableDeliveryWeight / 30)
    : 0;
  const contentWeight = 100 - deliveryWeight;
  const scaledContent = content.map((dimension) => ({ ...dimension, weight: Math.round(dimension.weight * contentWeight / 100) }));
  const scaledDelivery = delivery.map((dimension) => ({ ...dimension, weight: Math.round(dimension.weight * targetDeliveryWeight / 30) }));
  if (scaledContent.length) scaledContent[scaledContent.length - 1].weight += contentWeight - scaledContent.reduce((total, dimension) => total + dimension.weight, 0);
  if (scaledDelivery.length) scaledDelivery[scaledDelivery.length - 1].weight += deliveryWeight - scaledDelivery.reduce((total, dimension) => total + dimension.weight, 0);
  const breakdown = [...scaledContent, ...scaledDelivery];
  const hasDelivery = delivery.length > 0;
  const contentScore = calculateWeightedScore(content);
  const deliveryScore = calculateWeightedAverage(delivery);
  const score = calculateWeightedScore(breakdown);
  const vi = normalizedLanguage === 'vi';
  const answered = answers.filter((answer) => answer.response.trim().length > 0).length;
  return {
    score,
    scoreVersion: hasDelivery
      ? `multimodal.${mode.toLowerCase()}.${normalizedLanguage}.${usesFacialExpressionSummary ? 'v3' : 'v2'}`
      : mode === 'PRESENTATION' ? PRESENTATION_SCORE_VERSION : SCORE_VERSION,
    breakdown: hasDelivery ? breakdown : content,
    summary: assessment?.summary ?? (hasDelivery
      ? (vi ? `Bạn đã hoàn thành phần nội dung và được phân tích cách trình bày realtime. Điểm tổng hợp là ${score}/100.` : `Content and realtime delivery were evaluated. Your combined score is ${score}/100.`)
      : (vi ? `Đã chấm nội dung với ${answered}/${answers.length} câu trả lời. Dữ liệu coaching realtime chưa đủ để tính điểm delivery.` : `Content was evaluated for ${answered}/${answers.length} answers. Realtime delivery data was insufficient.`)),
    strengths: assessment?.strengths?.length ? assessment.strengths : content.filter((dimension) => dimension.score >= 70).slice(0, 3).map((dimension) => vi ? `${dimension.label} đang là điểm mạnh tương đối.` : `${dimension.label} is a relative strength.`),
    improvements: assessment?.improvements?.length ? assessment.improvements : [...content, ...delivery].filter((dimension) => dimension.score < 70).slice(0, 3).map((dimension) => vi ? `Cải thiện ${dimension.label.toLowerCase()}: ${dimension.evidence.toLowerCase()}.` : `Improve ${dimension.label.toLowerCase()}: ${dimension.evidence.toLowerCase()}.`),
    confidence: summary.confidence,
    scoreComposition: {
      contentWeight,
      deliveryWeight,
      targetContentWeight,
      targetDeliveryWeight,
      contentScore,
      deliveryScore,
      finalScore: score,
      status: hasDelivery ? 'READY' : 'INSUFFICIENT_DATA',
    },
  };
}
