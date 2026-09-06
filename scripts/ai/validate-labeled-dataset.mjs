import { readFile } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).filter((arg) => arg.startsWith('--')).map((arg) => {
  const [key, ...rest] = arg.slice(2).split('=');
  return [key, rest.join('=')];
}));
const inputPath = args.input;
if (!inputPath) throw new Error('Usage: node scripts/ai/validate-labeled-dataset.mjs --input=<labeled.ndjson> [--min-answers=20] [--min-media=20]');

const number = (value, name, line) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`DATASET_INVALID:${name}:line=${line}`);
  return value;
};
const inRange = (value, min, max, name, line) => {
  const parsed = number(value, name, line);
  if (parsed < min || parsed > max) throw new Error(`DATASET_OUT_OF_RANGE:${name}:line=${line}`);
  return parsed;
};

const lines = (await readFile(inputPath, 'utf8')).split(/\r?\n/).filter(Boolean);
if (!lines.length) throw new Error('DATASET_EMPTY');
const rows = lines.map((line, index) => {
  try { return JSON.parse(line); } catch { throw new Error(`DATASET_INVALID_JSON:line=${index + 1}`); }
});
if (rows[0]?.type !== 'manifest') throw new Error('DATASET_MANIFEST_REQUIRED');

const learnerRefs = new Set();
const exampleRaters = new Set();
const scoresByExample = new Map();
let answers = 0;
let media = 0;
for (let index = 1; index < rows.length; index += 1) {
  const row = rows[index];
  const line = index + 1;
  if (!row || typeof row !== 'object' || typeof row.type !== 'string') throw new Error(`DATASET_ROW_INVALID:line=${line}`);
  if (typeof row.exampleId !== 'string' || !row.exampleId) throw new Error(`DATASET_EXAMPLE_ID_REQUIRED:line=${line}`);
  const raterKey = `${row.exampleId}:${row.raterId ?? 'unknown'}`;
  if (exampleRaters.has(raterKey)) throw new Error(`DATASET_DUPLICATE_EXAMPLE_RATER:${raterKey}`);
  exampleRaters.add(raterKey);
  if (typeof row.learnerRef === 'string') learnerRefs.add(row.learnerRef);
  if (row.type === 'answer_label' || row.type === 'answer') {
    if (typeof row.response !== 'string' || !row.response.trim()) throw new Error(`ANSWER_RESPONSE_REQUIRED:line=${line}`);
    const score = inRange(row.score ?? row.humanScore, 0, 100, 'score', line);
    const scores = scoresByExample.get(row.exampleId) ?? [];
    scores.push(score);
    scoresByExample.set(row.exampleId, scores);
    answers += 1;
    continue;
  }
  if (row.type === 'media_label') {
    if (!['AUDIO', 'VIDEO'].includes(row.modality)) throw new Error(`MEDIA_MODALITY_INVALID:line=${line}`);
    if (!row.features || typeof row.features !== 'object') throw new Error(`MEDIA_FEATURES_REQUIRED:line=${line}`);
    if (!row.labels || typeof row.labels !== 'object') throw new Error(`MEDIA_LABELS_REQUIRED:line=${line}`);
    for (const [name, value] of Object.entries(row.features)) number(value, `feature.${name}`, line);
    for (const [name, value] of Object.entries(row.labels)) inRange(value, name === 'speakingRateWpm' ? 0 : 0, name === 'speakingRateWpm' ? 240 : 1, `label.${name}`, line);
    media += 1;
    continue;
  }
  throw new Error(`DATASET_TYPE_UNSUPPORTED:${row.type}:line=${line}`);
}

const minAnswers = Number(args['min-answers'] ?? 20);
const minMedia = Number(args['min-media'] ?? 20);
if (answers < minAnswers) throw new Error(`DATASET_NEEDS_MORE_ANSWER_LABELS:${answers}/${minAnswers}`);
if (media < minMedia) throw new Error(`DATASET_NEEDS_MORE_MEDIA_LABELS:${media}/${minMedia}`);
const maxRaterGap = Number(args['max-rater-gap'] ?? 25);
const disagreements = [...scoresByExample.entries()]
  .filter(([, scores]) => scores.length > 1)
  .map(([exampleId, scores]) => ({ exampleId, gap: Math.max(...scores) - Math.min(...scores) }))
  .filter((item) => item.gap > maxRaterGap);
if (disagreements.length) throw new Error(`DATASET_RATER_DISAGREEMENT:${JSON.stringify(disagreements.slice(0, 10))}`);
console.log(JSON.stringify({ valid: true, datasetVersion: rows[0].datasetVersion ?? 'unversioned', rows: rows.length - 1, answers, media, learnerGroups: learnerRefs.size, multiRaterExamples: [...scoresByExample.values()].filter((scores) => scores.length > 1).length }));
