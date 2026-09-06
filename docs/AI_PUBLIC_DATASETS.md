# Public datasets used by the AI training pipeline

The repository does not manufacture labels. Public data is imported with its original label semantics and remains separate from the consented Vietnamese learner dataset used for production scoring.

## Downloaded locally

### PSCR+ interrater agreement testing scores

- Source: <https://doi.org/10.5061/dryad.6m905qg6r>
- Local raw file: `data/external/pscr-plus/PSCR__dataset_for_analysis.csv`
- Intended use: rubric calibration, rater-training examples, and inter-rater agreement checks.
- Labels: four raters scored four student talks on a 0–4 public-speaking rubric.
- License: CC0 according to the dataset README.
- Limitation: 80 rating rows are not enough for a production model and contain no raw audio/video.

### RAVDESS speech audio

- Source: <https://zenodo.org/records/1188976>
- Local archive: `data/external/ravdess/Audio_Speech_Actors_01-24.zip`
- Intended use: voice-signal/emotion pretraining experiments and pipeline smoke tests.
- Labels: acted emotional expressions with perceptual validation; each file was rated 10 times in the source study.
- License: CC BY-NC-SA 4.0. It must not be used in a commercial deployment without the separate commercial license.
- Limitation: actors speak English scripted sentences; emotion is not the same as confidence, interview quality, or hiring suitability.

## Prepare metadata

After extracting the RAVDESS archive, run:

```bash
unzip -q data/external/ravdess/Audio_Speech_Actors_01-24.zip -d data/external/ravdess/audio
pnpm ai:import:public-datasets
```

This writes metadata-only NDJSON files under `data/processed/`. The raw and processed data directories are intentionally gitignored so licensed media is never pushed to GitHub or deployed to Vercel/Render.

To train the isolated experimental voice-emotion artifact after extraction:

```bash
pnpm ai:import:public-datasets
.venv-ai/bin/python services/ai-model/train_ravdess_emotion.py
```

The trainer holds out complete actors, reports balanced accuracy, and writes a `CANDIDATE` artifact by default. Do not pass `--publish` for the production interview scorer: this artifact predicts acted emotion and is intentionally not connected to learner ranking or hiring decisions.

## Production gate

Neither dataset is a substitute for the product dataset. Before publishing a learner-scoring model, collect consented Vietnamese interview/presentation recordings and have at least two trained raters label observable dimensions: content, structure, speaking rate, pause/filler rate, eye-contact ratio, head-pose stability, and expression range. Run `pnpm ai:validate:dataset` and require reviewer approval before publishing an artifact.
