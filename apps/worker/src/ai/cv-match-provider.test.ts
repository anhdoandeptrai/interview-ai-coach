import assert from 'node:assert/strict';
import test from 'node:test';
import { assessCvMatch } from './cv-match-provider.js';

test('CV Gemini evidence is limited to skills and verbatim excerpts that backend can verify', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only-secret';
  const originalFetch = globalThis.fetch;
  let prompt = '';
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as { contents: Array<{ parts: Array<{ text: string }> }> };
    prompt = body.contents[0].parts[0].text;
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({
        requiredMatches: [
          { skill: 'TypeScript', excerpt: 'Built TypeScript services and CI checks.' },
          { skill: 'Go', excerpt: 'Used Google Cloud for deployments.' },
        ],
        preferredMatches: [{ skill: 'React', excerpt: 'Mentored peers about teamwork.' }],
      }) }] } }],
      usageMetadata: { promptTokenCount: 90, candidatesTokenCount: 20 },
    }), { status: 200 });
  };
  try {
    const result = await assessCvMatch({
      requiredSkills: ['TypeScript', 'Go'],
      preferredSkills: ['React'],
      title: 'Frontend Engineer',
      description: 'Build frontend applications.',
        cvText: 'Built TypeScript services and CI checks. Used Google Cloud for deployments. Mentored peers about teamwork. candidate@example.com',
      requiredWeight: 70,
      preferredWeight: 20,
      contextWeight: 10,
      knownNames: ['Candidate Name'],
      useGemini: true,
    });
    assert.deepEqual(result.matchedRequiredSkills, ['TypeScript']);
    assert.deepEqual(result.matchedPreferredSkills, []);
    assert.deepEqual(result.missingRequiredSkills, ['Go']);
    assert.match(prompt, /\[email\]/);
    assert.doesNotMatch(prompt, /candidate@example.com/);
    assert.equal(result.provider, 'gemini');
  } finally {
    globalThis.fetch = originalFetch;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousKey;
  }
});

test('short CV skills require token boundaries and do not match Google or C++ substrings', async () => {
  const result = await assessCvMatch({
    requiredSkills: ['Go', 'C'],
    preferredSkills: [],
    title: 'Backend Engineer',
    description: 'Build reliable services.',
    cvText: 'Built Go services, deployed on Google Cloud, and maintained C++ tooling.',
    requiredWeight: 70,
    preferredWeight: 20,
    contextWeight: 10,
    useGemini: false,
  });
  assert.deepEqual(result.matchedRequiredSkills, ['Go']);
  assert.deepEqual(result.missingRequiredSkills, ['C']);
});
