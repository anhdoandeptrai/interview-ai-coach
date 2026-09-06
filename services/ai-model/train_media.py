"""Train voice/vision regression targets from human-labeled media features.

The publisher is deliberately strict. A media artifact is only eligible for
production after labels have been collected from real media, reviewed by more
than one rater, and evaluated with a learner-group split. This prevents
RAVDESS acted-emotion labels or duplicated examples from becoming interview
quality scores by accident.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from collections import defaultdict
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.multioutput import MultiOutputRegressor


TARGET_NAMES = (
    "speakingRateWpm",
    "pauseRatio",
    "fillerRate",
    "eyeContactRatio",
    "headPoseStability",
    "expressionRange",
)
TARGET_SCALES = {
    "speakingRateWpm": 240.0,
    "pauseRatio": 1.0,
    "fillerRate": 1.0,
    "eyeContactRatio": 1.0,
    "headPoseStability": 1.0,
    "expressionRange": 1.0,
}


def read_rows(path: Path) -> list[dict[str, Any]]:
    parsed: list[dict[str, Any]] = []
    for line_number, line in enumerate(path.read_text().splitlines(), start=1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError as error:
            raise SystemExit(f"DATASET_INVALID_JSON:line={line_number}") from error
        parsed.append(row)
    if not parsed or parsed[0].get("type") != "manifest":
        raise SystemExit("DATASET_MANIFEST_REQUIRED")
    manifest_version = parsed[0].get("datasetVersion")
    if not isinstance(manifest_version, str) or not manifest_version:
        raise SystemExit("DATASET_VERSION_REQUIRED")
    rows: list[dict[str, Any]] = []
    for row in parsed[1:]:
        if row.get("type") == "media_label":
            row.setdefault("datasetVersion", manifest_version)
        if row.get("type") == "media_label":
            row.setdefault("datasetVersion", manifest_version)
            rows.append(row)
    return rows


def validate_label_row(row: dict[str, Any], line_number: int) -> None:
    if not isinstance(row.get("exampleId"), str) or not row["exampleId"]:
        raise SystemExit(f"MEDIA_EXAMPLE_ID_REQUIRED:line={line_number}")
    if not isinstance(row.get("learnerRef"), str) or not row["learnerRef"]:
        raise SystemExit(f"MEDIA_LEARNER_REF_REQUIRED:line={line_number}")
    if row.get("modality") not in {"AUDIO", "VIDEO"}:
        raise SystemExit(f"MEDIA_MODALITY_INVALID:line={line_number}")
    if not isinstance(row.get("raterId"), str) or not row["raterId"]:
        raise SystemExit(f"MEDIA_RATER_ID_REQUIRED:line={line_number}")
    features = row.get("features")
    labels = row.get("labels")
    if not isinstance(features, dict) or not features:
        raise SystemExit(f"MEDIA_FEATURES_REQUIRED:line={line_number}")
    if not isinstance(labels, dict) or set(labels) != set(TARGET_NAMES):
        missing = sorted(set(TARGET_NAMES) - set(labels or {}))
        extra = sorted(set(labels or {}) - set(TARGET_NAMES))
        raise SystemExit(f"MEDIA_LABEL_SCHEMA_INVALID:line={line_number}:missing={missing}:extra={extra}")
    for name, value in features.items():
        if not isinstance(value, (int, float)) or not np.isfinite(value):
            raise SystemExit(f"MEDIA_FEATURE_INVALID:{name}:line={line_number}")
    for name in TARGET_NAMES:
        value = labels[name]
        maximum = TARGET_SCALES[name]
        if not isinstance(value, (int, float)) or not np.isfinite(value) or value < 0 or value > maximum:
            raise SystemExit(f"MEDIA_LABEL_OUT_OF_RANGE:{name}:line={line_number}")


def aggregate_examples(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for index, row in enumerate(rows, start=1):
        validate_label_row(row, index)
        grouped[row["exampleId"]].append(row)

    examples: list[dict[str, Any]] = []
    for example_id, ratings in grouped.items():
        learner_refs = {row["learnerRef"] for row in ratings}
        dataset_versions = {row.get("datasetVersion", "media-labeled.v1") for row in ratings}
        if len(learner_refs) != 1:
            raise SystemExit(f"MEDIA_EXAMPLE_MULTIPLE_LEARNERS:{example_id}")
        if len(dataset_versions) != 1:
            raise SystemExit(f"MEDIA_DATASET_VERSION_MISMATCH:{example_id}")
        first_features = ratings[0]["features"]
        if any(row["features"] != first_features for row in ratings[1:]):
            raise SystemExit(f"MEDIA_FEATURE_MISMATCH_BETWEEN_RATERS:{example_id}")
        labels = {name: float(np.mean([row["labels"][name] for row in ratings])) for name in TARGET_NAMES}
        examples.append({
            "exampleId": example_id,
            "learnerRef": next(iter(learner_refs)),
            "datasetVersion": next(iter(dataset_versions)),
            "features": first_features,
            "labels": labels,
            "raterIds": sorted({row["raterId"] for row in ratings}),
        })
    return examples


def split_by_learner(examples: list[dict[str, Any]]) -> tuple[list[int], list[int]]:
    learner_refs = sorted({example["learnerRef"] for example in examples})
    validation_count = max(1, int(np.ceil(len(learner_refs) * 0.2)))
    ordered = sorted(learner_refs, key=lambda ref: hashlib.sha256(ref.encode()).hexdigest())
    validation_learners = set(ordered[:validation_count])
    validation = [index for index, example in enumerate(examples) if example["learnerRef"] in validation_learners]
    training = [index for index, example in enumerate(examples) if example["learnerRef"] not in validation_learners]
    return training, validation


def clipped_predictions(predictions: np.ndarray) -> np.ndarray:
    limits = np.array([TARGET_SCALES[name] for name in TARGET_NAMES], dtype=float)
    return np.clip(predictions, 0, limits)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--publish", action="store_true")
    parser.add_argument("--min-examples", type=int, default=30)
    parser.add_argument("--min-learner-groups", type=int, default=5)
    parser.add_argument("--min-raters", type=int, default=2)
    parser.add_argument("--min-multi-rater-coverage", type=float, default=0.8)
    parser.add_argument("--max-rater-disagreement", type=float, default=0.25)
    parser.add_argument("--max-normalized-mae", type=float, default=0.2)
    args = parser.parse_args()

    rows = read_rows(Path(args.input))
    if len(rows) < args.min_examples:
        raise SystemExit(f"Need at least {args.min_examples} labeled media rows; got {len(rows)}")
    examples = aggregate_examples(rows)
    if len(examples) < args.min_examples:
        raise SystemExit(f"Need at least {args.min_examples} unique labeled media examples; got {len(examples)}")
    learner_groups = {example["learnerRef"] for example in examples}
    raters = {rater for example in examples for rater in example["raterIds"]}
    multi_rater_examples = sum(len(example["raterIds"]) >= args.min_raters for example in examples)
    coverage = multi_rater_examples / len(examples)
    disagreement_by_example: dict[str, float] = {}
    for row in rows:
        disagreement_by_example.setdefault(row["exampleId"], 0.0)
    grouped_ratings: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in rows:
        grouped_ratings[row["exampleId"]].append(row)
    for example_id, ratings in grouped_ratings.items():
        disagreement_by_example[example_id] = float(np.mean([
            (max(row["labels"][name] for row in ratings) - min(row["labels"][name] for row in ratings)) / TARGET_SCALES[name]
            for name in TARGET_NAMES
        ]))
    max_rater_disagreement = max(disagreement_by_example.values(), default=0.0)
    if args.publish and len(learner_groups) < args.min_learner_groups:
        raise SystemExit(f"PUBLISH_BLOCKED_LEARNER_GROUPS:{len(learner_groups)}<{args.min_learner_groups}")
    if args.publish and len(raters) < args.min_raters:
        raise SystemExit(f"PUBLISH_BLOCKED_RATERS:{len(raters)}<{args.min_raters}")
    if args.publish and coverage < args.min_multi_rater_coverage:
        raise SystemExit(f"PUBLISH_BLOCKED_MULTI_RATER_COVERAGE:{coverage:.3f}<{args.min_multi_rater_coverage:.3f}")
    if args.publish and max_rater_disagreement > args.max_rater_disagreement:
        raise SystemExit(f"PUBLISH_BLOCKED_RATER_DISAGREEMENT:{max_rater_disagreement:.3f}>{args.max_rater_disagreement:.3f}")

    feature_names = sorted({name for example in examples for name in example["features"]})
    matrix = np.array([[float(example["features"].get(name, 0.0)) for name in feature_names] for example in examples])
    targets = np.array([[float(example["labels"][name]) for name in TARGET_NAMES] for example in examples])
    training_indices, validation_indices = split_by_learner(examples)
    if not training_indices or not validation_indices:
        raise SystemExit("MEDIA_GROUP_SPLIT_FAILED")
    model = MultiOutputRegressor(RandomForestRegressor(n_estimators=160, random_state=42, min_samples_leaf=2))
    model.fit(matrix[training_indices], targets[training_indices])
    predictions = clipped_predictions(model.predict(matrix[validation_indices]))
    errors = np.abs(targets[validation_indices] - predictions)
    mae_by_target = {name: round(float(np.mean(errors[:, index])), 4) for index, name in enumerate(TARGET_NAMES)}
    normalized_mae = float(np.mean(errors / np.array([TARGET_SCALES[name] for name in TARGET_NAMES])))
    if args.publish and normalized_mae > args.max_normalized_mae:
        raise SystemExit(f"PUBLISH_BLOCKED_VALIDATION_NORMALIZED_MAE:{normalized_mae:.4f}>{args.max_normalized_mae}")

    artifact = {
        "status": "PUBLISHED" if args.publish else "CANDIDATE",
        "modelVersion": "learned-media.random-forest.v2",
        "datasetVersion": examples[0]["datasetVersion"],
        "featureSetVersion": "media-features.v1",
        "labelSchemaVersion": "media-labels.v1",
        "featureNames": feature_names,
        "targetNames": list(TARGET_NAMES),
        "trainingExamples": len(training_indices),
        "labeledExamples": len(examples),
        "learnerGroups": len(learner_groups),
        "raterCount": len(raters),
        "multiRaterCoverage": round(coverage, 4),
        "maxRaterDisagreement": round(max_rater_disagreement, 4),
        "model": model,
        "validation": {
            "examples": len(validation_indices),
            "learnerGroups": len({examples[index]["learnerRef"] for index in validation_indices}),
            "normalizedMae": round(normalized_mae, 4),
            "maeByTarget": mae_by_target,
            "confidence": max(0.0, min(1.0, 1.0 - normalized_mae)),
        },
    }
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, args.output)
    print(json.dumps({key: value for key, value in artifact.items() if key != "model"}, default=str))


if __name__ == "__main__":
    main()
