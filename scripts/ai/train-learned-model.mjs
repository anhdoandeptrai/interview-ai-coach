import { readFile, writeFile } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).filter((arg) => arg.startsWith('--')).map((arg) => {
  const [key, ...rest] = arg.slice(2).split('=');
  return [key, rest.join('=')];
}));
const inputPath = args.input;
const outputPath = args.output;
if (!inputPath || !outputPath) throw new Error('Usage: node scripts/ai/train-learned-model.mjs --input=<research.ndjson> --output=<model.json>');

function features(text) {
  const normalized = String(text ?? '').replace(/\s+/g, ' ').trim();
  const sentences = normalized.split(/[.!?]+/).map((part) => part.trim()).filter(Boolean);
  return [
    1,
    Math.min(normalized.length / 1600, 1),
    /(built|created|designed|led|implemented|improved|measured|delivered|xây dựng|thiết kế|triển khai|đo lường)/i.test(normalized) ? 1 : 0,
    Math.min(sentences.length / 5, 1),
    Math.min((normalized.match(/\b\d+(?:\.\d+)?\b/g) ?? []).length / 3, 1),
  ];
}

function multiply(matrix, vector) {
  return matrix.map((row) => row.reduce((sum, value, index) => sum + value * vector[index], 0));
}

function solve(matrix, vector) {
  const augmented = matrix.map((row, index) => [...row, vector[index]]);
  for (let column = 0; column < augmented.length; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < augmented.length; row += 1) if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    if (Math.abs(augmented[pivot][column]) < 1e-10) throw new Error('TRAINING_MATRIX_SINGULAR');
    [augmented[column], augmented[pivot]] = [augmented[pivot], augmented[column]];
    const divisor = augmented[column][column];
    for (let index = column; index <= augmented.length; index += 1) augmented[column][index] /= divisor;
    for (let row = 0; row < augmented.length; row += 1) {
      if (row === column) continue;
      const factor = augmented[row][column];
      for (let index = column; index <= augmented.length; index += 1) augmented[row][index] -= factor * augmented[column][index];
    }
  }
  return augmented.map((row) => row.at(-1));
}

const source = await readFile(inputPath, 'utf8');
const examples = source.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line)).filter((row) => row.type === 'answer' && typeof row.response === 'string' && typeof row.score === 'number');
if (examples.length < 5) throw new Error(`TRAINING_NEEDS_AT_LEAST_5_LABELLED_ANSWERS:${examples.length}`);

const train = examples.filter((_, index) => index % 5 !== 0);
const validation = examples.filter((_, index) => index % 5 === 0);
const dimension = 5;
const gram = Array.from({ length: dimension }, () => Array(dimension).fill(0));
const target = Array(dimension).fill(0);
for (const example of train) {
  const row = features(example.response);
  for (let left = 0; left < dimension; left += 1) {
    target[left] += row[left] * example.score;
    for (let right = 0; right < dimension; right += 1) gram[left][right] += row[left] * row[right];
  }
}
for (let index = 1; index < dimension; index += 1) gram[index][index] += 1;
const weights = solve(gram, target);
const predict = (example) => Math.max(0, Math.min(100, multiply([features(example.response)], weights)[0]));
const metrics = (items) => {
  const errors = items.map((item) => predict(item) - item.score);
  return {
    examples: items.length,
    mae: Math.round((errors.reduce((sum, error) => sum + Math.abs(error), 0) / items.length) * 100) / 100,
    rmse: Math.round(Math.sqrt(errors.reduce((sum, error) => sum + error * error, 0) / items.length) * 100) / 100,
  };
};

const model = {
  modelVersion: 'learned-content.linear.v0',
  datasetVersion: examples[0].datasetVersion ?? 'research.v1',
  featureSetVersion: 'content-features.v1',
  task: 'answer-evaluation',
  status: 'CANDIDATE',
  weights: { intercept: weights[0], responseLength: weights[1], evidence: weights[2], structure: weights[3], specificity: weights[4] },
  metrics: { train: metrics(train), validation: metrics(validation) },
  trainingExamples: examples.length,
  createdAt: new Date().toISOString(),
  rollout: { mode: 'shadow', productionScoreAuthority: 'rubric.v1', requiresReview: true },
};
await writeFile(outputPath, `${JSON.stringify(model, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ outputPath, modelVersion: model.modelVersion, datasetVersion: model.datasetVersion, trainingExamples: model.trainingExamples, validation: model.metrics.validation }));
