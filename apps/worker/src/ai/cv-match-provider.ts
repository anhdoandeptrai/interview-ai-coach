import { z } from 'zod';
import { callGeminiJson, minimizePersonalData } from '@interview/ai-provider';

const evidenceSchema = z.object({
  skill: z.string().min(1).max(120),
  excerpt: z.string().min(8).max(500),
});

const resultSchema = z.object({
  requiredMatches: z.array(evidenceSchema).max(80),
  preferredMatches: z.array(evidenceSchema).max(80),
});

const responseSchema = {
  type: 'OBJECT',
  properties: {
    requiredMatches: { type: 'ARRAY', items: { type: 'OBJECT', properties: { skill: { type: 'STRING' }, excerpt: { type: 'STRING' } }, required: ['skill', 'excerpt'] } },
    preferredMatches: { type: 'ARRAY', items: { type: 'OBJECT', properties: { skill: { type: 'STRING' }, excerpt: { type: 'STRING' } }, required: ['skill', 'excerpt'] } },
  },
  required: ['requiredMatches', 'preferredMatches'],
};

export type CvMatchInput = {
  requiredSkills: string[];
  preferredSkills: string[];
  title: string;
  description: string;
  cvText: string;
  requiredWeight: number;
  preferredWeight: number;
  contextWeight: number;
  knownNames?: string[];
  useGemini: boolean;
};

function normalize(value: string) {
  return value.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
}

function skillPattern(skill: string) {
  const parts = skill.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return null;
  const phrase = parts.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  return new RegExp(`(^|[^\\p{L}\\p{N}+#.])(${phrase})(?=$|[^\\p{L}\\p{N}+#.])`, 'iu');
}

function hasSkillMatch(text: string, skill: string) {
  const pattern = skillPattern(skill);
  return pattern ? pattern.test(text) : false;
}

function calculateContextRatio(title: string, description: string, cvText: string) {
  const cv = normalize(cvText);
  const terms = `${title} ${description}`.toLowerCase().split(/[^a-z0-9+#.À-ỹ]+/u).filter((term) => term.length >= 4);
  const matches = [...new Set(terms)].filter((term) => cv.includes(term)).length;
  return terms.length ? Math.min(matches / Math.min(terms.length, 20), 1) : 0;
}

function verifyEvidence(items: z.infer<typeof resultSchema>['requiredMatches'], allowedSkills: string[], cvText: string) {
  const allowed = new Map(allowedSkills.map((skill) => [normalize(skill), skill]));
  const cv = normalize(cvText);
  const verified = new Map<string, { skill: string; excerpt: string }>();
  for (const item of items) {
    const canonicalSkill = allowed.get(normalize(item.skill));
    const excerpt = item.excerpt.trim();
    if (!canonicalSkill || normalize(excerpt).length < 8 || !hasSkillMatch(excerpt, canonicalSkill) || !cv.includes(normalize(excerpt))) continue;
    verified.set(normalize(canonicalSkill), { skill: canonicalSkill, excerpt });
  }
  return [...verified.values()];
}

export async function assessCvMatch(input: CvMatchInput) {
  const safeCv = minimizePersonalData(input.cvText, input.knownNames);
  let requiredEvidence: { skill: string; excerpt: string }[] = [];
  let preferredEvidence: { skill: string; excerpt: string }[] = [];
  let provider = 'local-v1';
  let model = 'local-cv-match.v1';
  let promptVersion = 'cv-match.v1';
  let inputTokens = 0;
  let outputTokens = 0;
  let latencyMs = 0;

  if (input.useGemini) {
    const remote = await callGeminiJson({
      schema: responseSchema,
      parse: (value) => resultSchema.parse(value),
      prompt: [
        'Assess evidence of job skills in the supplied CV text. Do not infer a skill unless the exact CV text excerpt supports it.',
        'Return only requiredMatches and preferredMatches. Each match must cite a short verbatim excerpt copied from the CV. Never add a skill outside the supplied lists.',
        `Required skills: ${JSON.stringify(input.requiredSkills)}`,
        `Preferred skills: ${JSON.stringify(input.preferredSkills)}`,
        `Role: ${input.title}\nRole description: ${input.description.slice(0, 5000)}`,
        `CV text:\n${safeCv.slice(0, 16000)}`,
      ].join('\n\n'),
    });
    requiredEvidence = verifyEvidence(remote.value.requiredMatches, input.requiredSkills, input.cvText);
    preferredEvidence = verifyEvidence(remote.value.preferredMatches, input.preferredSkills, input.cvText);
    provider = 'gemini';
    model = remote.model;
    promptVersion = 'cv-match.evidence.v1';
    inputTokens = remote.inputTokens;
    outputTokens = remote.outputTokens;
    latencyMs = remote.latencyMs;
  } else {
    const cv = normalize(input.cvText);
    const localMatches = (skills: string[]) => skills.flatMap((skill) => {
      const pattern = skillPattern(skill);
      const match = pattern?.exec(input.cvText);
      if (!match) return [];
      const start = (match.index ?? 0) + match[1].length;
      const end = start + match[2].length;
      return [{ skill, excerpt: input.cvText.slice(Math.max(start - 40, 0), Math.min(end + 100, input.cvText.length)).trim() }];
    });
    requiredEvidence = localMatches(input.requiredSkills);
    preferredEvidence = localMatches(input.preferredSkills);
  }

  const matchedRequiredSkills = requiredEvidence.map((item) => item.skill);
  const matchedPreferredSkills = preferredEvidence.map((item) => item.skill);
  const requiredRatio = input.requiredSkills.length ? matchedRequiredSkills.length / input.requiredSkills.length : 0;
  const preferredRatio = input.preferredSkills.length ? matchedPreferredSkills.length / input.preferredSkills.length : 0;
  const contextRatio = calculateContextRatio(input.title, input.description, input.cvText);
  const requiredPoints = Math.round(requiredRatio * input.requiredWeight * 100) / 100;
  const preferredPoints = Math.round(preferredRatio * input.preferredWeight * 100) / 100;
  const contextPoints = Math.round(contextRatio * input.contextWeight * 100) / 100;
  return {
    score: Math.max(0, Math.min(100, Math.round((requiredPoints + preferredPoints + contextPoints) * 100) / 100)),
    matchedRequiredSkills,
    missingRequiredSkills: input.requiredSkills.filter((skill) => !matchedRequiredSkills.some((match) => normalize(match) === normalize(skill))),
    matchedPreferredSkills,
    scoreBreakdown: {
      requiredSkills: requiredPoints,
      preferredSkills: preferredPoints,
      roleContext: contextPoints,
      weights: { requiredSkills: input.requiredWeight, preferredSkills: input.preferredWeight, roleContext: input.contextWeight },
    },
    evidence: { required: requiredEvidence, preferred: preferredEvidence },
    provider,
    model,
    promptVersion,
    inputTokens,
    outputTokens,
    latencyMs,
  };
}
