import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).filter((arg) => arg.startsWith('--')).map((arg) => {
  const [key, ...rest] = arg.slice(2).split('=');
  return [key, rest.join('=')];
}));

const root = resolve(process.cwd());
const ravdessDir = resolve(args['ravdess-dir'] ?? 'data/external/ravdess/audio');
const pscrPath = resolve(args.pscr ?? 'data/external/pscr-plus/PSCR__dataset_for_analysis.csv');
const outputDir = resolve(args.output ?? 'data/processed');

const emotionNames = {
  '01': 'neutral',
  '02': 'calm',
  '03': 'happy',
  '04': 'sad',
  '05': 'angry',
  '06': 'fearful',
  '07': 'disgust',
  '08': 'surprised',
};

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}

function parseCsvLine(line) {
  const cells = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && line[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {
      cells.push(value);
      value = '';
    } else value += char;
  }
  cells.push(value);
  return cells;
}

async function importRavdess() {
  const files = (await walk(ravdessDir)).filter((path) => path.toLowerCase().endsWith('.wav')).sort();
  const rows = [
    {
      type: 'manifest',
      datasetVersion: 'ravdess-speech-emotion.v1',
      task: 'voice_emotion_pretraining',
      labelSource: 'actor_stimulus_with_10_rater_validation',
      sourceUrl: 'https://zenodo.org/records/1188976',
      license: 'CC BY-NC-SA-4.0',
      restriction: 'research_non_commercial_until_commercial_license_is_obtained',
      warning: 'Do not use these acted-emotion labels as interview quality, confidence, or hiring labels.',
    },
  ];
  for (const path of files) {
    const parts = path.split('/').at(-1).replace(/\.wav$/i, '').split('-');
    if (parts.length !== 7 || parts[0] !== '03' || parts[1] !== '01') continue;
    const [, , emotionCode, intensityCode, statementCode, repetitionCode, actorCode] = parts;
    rows.push({
      type: 'audio_label',
      exampleId: `ravdess:${parts.join('-')}`,
      relativePath: relative(root, path),
      actorId: actorCode,
      emotionCode,
      emotion: emotionNames[emotionCode] ?? 'unknown',
      intensity: intensityCode === '02' ? 'strong' : 'normal',
      statement: statementCode === '02' ? 'dogs_are_sitting_by_the_door' : 'kids_are_talking_by_the_door',
      repetition: repetitionCode,
      labelSemantics: 'perceptually_validated_acted_emotion',
    });
  }
  await writeFile(join(outputDir, 'ravdess-speech-emotion.ndjson'), `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`);
  return { rows: rows.length - 1, output: join(outputDir, 'ravdess-speech-emotion.ndjson') };
}

async function importPscr() {
  const lines = (await readFile(pscrPath, 'utf8')).split(/\r?\n/).filter(Boolean);
  const [header, ...data] = lines.map(parseCsvLine);
  const indexes = Object.fromEntries(header.map((name, index) => [name, index]));
  const rows = [
    {
      type: 'manifest',
      datasetVersion: 'pscr-plus.interrater.v1',
      task: 'public_speaking_rubric_calibration',
      labelSource: 'four_human_raters',
      sourceUrl: 'https://doi.org/10.5061/dryad.6m905qg6r',
      license: 'CC0',
      warning: 'This is a rubric calibration set with 4 talks; it is not enough to train a production model.',
    },
  ];
  for (const cells of data) {
    if (cells.length !== header.length) continue;
    const itemNumber = Number(cells[indexes.item_num]);
    const raterId = cells[indexes.rater];
    for (const talkId of ['talk_1', 'talk_2', 'talk_3', 'talk_4']) {
      const score = Number(cells[indexes[talkId]]);
      rows.push({
        type: 'human_rubric_label',
        exampleId: `pscr-plus:${talkId}:item-${itemNumber}`,
        raterId,
        talkId,
        rubricItem: cells[indexes.itemdesc],
        score0to4: score,
        score0to100: Math.round((score / 4) * 100),
        labelSemantics: 'human_public_speaking_competency_rubric',
      });
    }
  }
  await writeFile(join(outputDir, 'pscr-plus-rubric.ndjson'), `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`);
  return { rows: rows.length - 1, output: join(outputDir, 'pscr-plus-rubric.ndjson') };
}

await mkdir(outputDir, { recursive: true });
const [ravdess, pscr] = await Promise.all([importRavdess(), importPscr()]);
console.log(JSON.stringify({ imported: [ravdess, pscr] }, null, 2));
