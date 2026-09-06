import { readFile, writeFile } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).filter((arg) => arg.startsWith('--')).map((arg) => {
  const [key, ...rest] = arg.slice(2).split('=');
  return [key, rest.join('=')];
}));
if (!args.input || !args.output || !args.url) throw new Error('Usage: node scripts/ai/enrich-media-label-queue.mjs --input=<queue.ndjson> --output=<queue-with-features.ndjson> --url=<model-service-url> [--api-key=<key>]');

const rows = (await readFile(args.input, 'utf8')).split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
const output = [];
for (const row of rows) {
  if (row.type !== 'media_label_task') {
    output.push(row);
    continue;
  }
  const response = await fetch(`${args.url.replace(/\/$/, '')}/ai`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(args['api-key'] ? { authorization: `Bearer ${args['api-key']}` } : {}) },
    body: JSON.stringify({ task: 'media-feature-extraction', model: 'feature-extractor.v1', input: { mediaUrl: row.mediaUrl, modality: row.modality, mime: row.mime } }),
  });
  if (!response.ok) throw new Error(`FEATURE_EXTRACTION_FAILED:${row.exampleId}:${response.status}`);
  const body = await response.json();
  if (body.result?.status !== 'READY' || !body.result.features || Object.keys(body.result.features).length === 0) throw new Error(`FEATURE_EXTRACTION_EMPTY:${row.exampleId}`);
  const { mediaUrl, ...safeRow } = row;
  output.push({ ...safeRow, featureSetVersion: body.result.featureSetVersion, features: body.result.features });
}
await writeFile(args.output, `${output.map((row) => JSON.stringify(row)).join('\n')}\n`);
console.log(JSON.stringify({ tasks: output.filter((row) => row.type === 'media_label_task').length, output: args.output }));
