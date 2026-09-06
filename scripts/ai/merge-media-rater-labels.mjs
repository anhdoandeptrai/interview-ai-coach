import { readFile, writeFile } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).filter((arg) => arg.startsWith('--')).map((arg) => {
  const [key, ...rest] = arg.slice(2).split('=');
  return [key, rest.join('=')];
}));

const tasksPath = args.tasks;
const raterPaths = (args.raters ?? '').split(',').map((value) => value.trim()).filter(Boolean);
const outputPath = args.output;
if (!tasksPath || raterPaths.length < 2 || !outputPath) {
  throw new Error('Usage: node scripts/ai/merge-media-rater-labels.mjs --tasks=<queue.ndjson> --raters=<rater-a.csv,rater-b.csv> --output=<media-labeled.ndjson>');
}

const targetNames = ['speakingRateWpm', 'pauseRatio', 'fillerRate', 'eyeContactRatio', 'headPoseStability', 'expressionRange'];
const targetMaximum = Object.fromEntries(targetNames.map((name) => [name, name === 'speakingRateWpm' ? 240 : 1]));
const parseJsonLines = (text) => text.split(/\r?\n/).filter(Boolean).map((line, index) => {
  try { return JSON.parse(line); } catch { throw new Error(`INVALID_JSON:line=${index + 1}`); }
});
const unquote = (value) => value.trim().replace(/^"|"$/g, '').replace(/""/g, '"');
const parseCsv = (text, path) => {
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (!lines.length) throw new Error(`RATER_FILE_EMPTY:${path}`);
  const headers = lines[0].split(',').map(unquote);
  const required = ['exampleId', 'raterId', ...targetNames];
  for (const name of required) if (!headers.includes(name)) throw new Error(`RATER_COLUMN_REQUIRED:${name}:${path}`);
  return lines.slice(1).map((line, index) => {
    const values = line.split(',').map(unquote);
    const row = Object.fromEntries(headers.map((header, valueIndex) => [header, values[valueIndex] ?? '']));
    for (const name of targetNames) {
      const value = Number(row[name]);
      const maximum = targetMaximum[name];
      if (!Number.isFinite(value) || value < 0 || value > maximum) throw new Error(`RATER_LABEL_OUT_OF_RANGE:${name}:${path}:line=${index + 2}`);
      row[name] = value;
    }
    if (!row.exampleId || !row.raterId) throw new Error(`RATER_ID_REQUIRED:${path}:line=${index + 2}`);
    return row;
  });
};

const tasks = parseJsonLines(await readFile(tasksPath, 'utf8'));
const manifest = tasks.find((row) => row.type === 'manifest');
if (!manifest || !manifest.datasetVersion) throw new Error('TASK_MANIFEST_REQUIRED');
const taskByExample = new Map(tasks.filter((row) => row.type === 'media_label_task').map((row) => [row.exampleId, row]));
if (!taskByExample.size) throw new Error('MEDIA_LABEL_TASKS_EMPTY');

const labelsByExample = new Map();
for (const raterPath of raterPaths) {
  const rows = parseCsv(await readFile(raterPath, 'utf8'), raterPath);
  for (const row of rows) {
    const task = taskByExample.get(row.exampleId);
    if (!task) throw new Error(`RATER_EXAMPLE_NOT_IN_QUEUE:${row.exampleId}`);
    if (labelsByExample.has(`${row.exampleId}:${row.raterId}`)) throw new Error(`DUPLICATE_EXAMPLE_RATER:${row.exampleId}:${row.raterId}`);
    const values = Object.fromEntries(targetNames.map((name) => [name, row[name]]));
    const labeled = labelsByExample.get(row.exampleId) ?? [];
    labeled.push({ task, raterId: row.raterId, values });
    labelsByExample.set(row.exampleId, labeled);
  }
}

if (labelsByExample.size !== taskByExample.size) throw new Error(`UNLABELED_TASKS:${taskByExample.size - labelsByExample.size}`);
for (const [exampleId, labels] of labelsByExample) {
  const raters = new Set(labels.map((row) => row.raterId));
  if (raters.size < 2) throw new Error(`NEEDS_TWO_RATERS:${exampleId}`);
}

const output = [JSON.stringify({
  type: 'manifest',
  datasetVersion: args['dataset-version'] ?? 'media-labeled.v1',
  task: 'consented_interview_media_quality',
  labelSource: 'two_or_more_human_raters',
  labelSchemaVersion: 'media-labels.v1',
  rawMediaIncluded: false,
})];
for (const labels of labelsByExample.values()) {
  for (const row of labels) {
    output.push(JSON.stringify({
      type: 'media_label',
      datasetVersion: args['dataset-version'] ?? 'media-labeled.v1',
      exampleId: row.task.exampleId,
      learnerRef: row.task.learnerRef,
      modality: row.task.modality,
      features: row.task.features,
      labels: row.values,
      raterId: row.raterId,
    }));
  }
}
await writeFile(outputPath, `${output.join('\n')}\n`);
console.log(JSON.stringify({ validRows: output.length - 1, uniqueExamples: labelsByExample.size, raterFiles: raterPaths.length, output: outputPath }));
