type MatchInput = {
  title: string;
  description: string;
  text: string;
  requiredSkills: string[];
  preferredSkills: string[];
  requiredWeight: number;
  preferredWeight: number;
  contextWeight: number;
  threshold: number;
};

function normalize(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/gu, '');
}

const stopWords = new Set([
  'about', 'after', 'also', 'and', 'are', 'as', 'at', 'be', 'can', 'for', 'from', 'have', 'into', 'is', 'job', 'must', 'of', 'or', 'our', 'role', 'the', 'their', 'this', 'to', 'with', 'you', 'your',
  'cua', 'va', 'la', 'trong', 'cho', 'mot', 'nhung', 'cac', 'den', 'tai', 'voi', 'kinh', 'nghiem', 'ung', 'vien', 'cong', 'viec', 'yeu', 'cau',
]);

function excerpt(source: string, term: string): string {
  const literal = source.toLowerCase().indexOf(term.toLowerCase());
  const offset = literal >= 0 ? literal : normalize(source).indexOf(normalize(term));
  if (offset < 0) return '';
  return source.slice(Math.max(0, offset - 48), Math.min(source.length, offset + term.length + 72)).trim();
}

export function matchCvText(input: MatchInput) {
  const normalizedCv = normalize(input.text);
  const required = input.requiredSkills;
  const preferred = input.preferredSkills;
  const matchedRequired = required.filter((skill) => normalizedCv.includes(normalize(skill)));
  const matchedPreferred = preferred.filter((skill) => normalizedCv.includes(normalize(skill)));
  const missingRequired = required.filter((skill) => !matchedRequired.includes(skill));
  const skillTokens = new Set([...required, ...preferred].flatMap((skill) => normalize(skill).match(/[\p{L}\p{N}+#.]+/gu) ?? []));
  const contextCandidates = normalize(`${input.title} ${input.description}`).match(/[\p{L}\p{N}+#.]+/gu) ?? [];
  const contextTerms = [...new Set(contextCandidates)].filter((term) => term.length >= 4 && !stopWords.has(term) && !skillTokens.has(term)).slice(0, 24);
  const matchedContextTerms = contextTerms.filter((term) => normalizedCv.includes(term));
  const configuredWeights = {
    requiredSkills: input.requiredWeight,
    preferredSkills: input.preferredWeight,
    roleContext: input.contextWeight,
  };
  const activeWeights = {
    requiredSkills: required.length ? input.requiredWeight : 0,
    preferredSkills: preferred.length ? input.preferredWeight : 0,
    roleContext: contextTerms.length ? input.contextWeight : 0,
  };
  const activeWeightTotal = Object.values(activeWeights).reduce((sum, weight) => sum + weight, 0);
  const effectiveWeights = { ...activeWeights };
  if (activeWeightTotal > 0) {
    for (const key of Object.keys(effectiveWeights) as (keyof typeof effectiveWeights)[]) {
      effectiveWeights[key] = Math.round(activeWeights[key] / activeWeightTotal * 100);
    }
    const lastActive = (Object.keys(effectiveWeights) as (keyof typeof effectiveWeights)[]).filter((key) => activeWeights[key] > 0).at(-1);
    if (lastActive) effectiveWeights[lastActive] += 100 - Object.values(effectiveWeights).reduce((sum, weight) => sum + weight, 0);
  }
  const requiredPoints = required.length ? matchedRequired.length / required.length * effectiveWeights.requiredSkills : 0;
  const preferredPoints = preferred.length ? matchedPreferred.length / preferred.length * effectiveWeights.preferredSkills : 0;
  const contextPoints = contextTerms.length ? matchedContextTerms.length / contextTerms.length * effectiveWeights.roleContext : 0;
  const score = Math.round(requiredPoints + preferredPoints + contextPoints);
  return {
    score,
    threshold: input.threshold,
    eligibleForInterview: score >= input.threshold,
    matchedRequiredSkills: matchedRequired,
    missingRequiredSkills: missingRequired,
    matchedPreferredSkills: matchedPreferred,
    matchedContextTerms,
    evidence: {
      required: matchedRequired.map((skill) => ({ skill, excerpt: excerpt(input.text, skill) })),
      preferred: matchedPreferred.map((skill) => ({ skill, excerpt: excerpt(input.text, skill) })),
      context: matchedContextTerms.map((skill) => ({ skill, excerpt: excerpt(input.text, skill) })),
    },
    scoreBreakdown: {
      requiredSkills: Math.round(requiredPoints * 100) / 100,
      preferredSkills: Math.round(preferredPoints * 100) / 100,
      roleContext: Math.round(contextPoints * 100) / 100,
      weights: effectiveWeights,
    },
    weights: effectiveWeights,
    configuredWeights,
  };
}
