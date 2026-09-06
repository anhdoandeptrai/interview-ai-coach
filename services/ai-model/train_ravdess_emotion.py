"""Train an experimental, speaker-disjoint RAVDESS emotion classifier.

This artifact is deliberately separate from the product interview-quality model.
RAVDESS contains acted English emotion, not confidence or hiring labels.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import joblib
import librosa
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, balanced_accuracy_score
from sklearn.model_selection import GroupShuffleSplit


def extract_features(path: Path) -> np.ndarray:
    signal, sample_rate = librosa.load(path, sr=16_000, mono=True, duration=12)
    if signal.size == 0:
        raise ValueError(f"EMPTY_AUDIO:{path}")
    mfcc = librosa.feature.mfcc(y=signal, sr=sample_rate, n_mfcc=13)
    rms = librosa.feature.rms(y=signal)[0]
    zcr = librosa.feature.zero_crossing_rate(signal)[0]
    centroid = librosa.feature.spectral_centroid(y=signal, sr=sample_rate)[0]
    return np.concatenate([
        np.mean(mfcc, axis=1),
        np.std(mfcc, axis=1),
        np.array([np.mean(rms), np.std(rms), np.mean(zcr), np.std(zcr), np.mean(centroid), np.std(centroid)]),
    ])


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--metadata", default="data/processed/ravdess-speech-emotion.ndjson")
    parser.add_argument("--output", default="models/ravdess-emotion.joblib")
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()

    rows = [json.loads(line) for line in Path(args.metadata).read_text().splitlines() if line.strip()]
    examples = [row for row in rows if row.get("type") == "audio_label"]
    if len(examples) < 100:
        raise SystemExit(f"Need at least 100 audio examples; got {len(examples)}")

    features = []
    labels = []
    groups = []
    usable_rows = []
    for row in examples:
        try:
            features.append(extract_features(Path(row["relativePath"])))
            labels.append(row["emotion"])
            groups.append(row["actorId"])
            usable_rows.append(row)
        except Exception as error:
            print(f"SKIP {row.get('relativePath')}: {error}")
    matrix = np.array(features)
    target = np.array(labels)
    group_split = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_indices, validation_indices = next(group_split.split(matrix, target, groups))
    model = RandomForestClassifier(n_estimators=240, random_state=42, class_weight="balanced_subsample", min_samples_leaf=2, n_jobs=-1)
    model.fit(matrix[train_indices], target[train_indices])
    prediction = model.predict(matrix[validation_indices])
    accuracy = float(accuracy_score(target[validation_indices], prediction))
    balanced_accuracy = float(balanced_accuracy_score(target[validation_indices], prediction))
    artifact = {
        "status": "PUBLISHED" if args.publish else "CANDIDATE",
        "modelVersion": "ravdess-emotion.random-forest.v1",
        "datasetVersion": rows[0].get("datasetVersion", "ravdess-speech-emotion.v1"),
        "featureSetVersion": "ravdess-audio-mfcc.v1",
        "featureNames": [f"mfcc_mean_{i}" for i in range(13)] + [f"mfcc_std_{i}" for i in range(13)] + ["rms_mean", "rms_std", "zcr_mean", "zcr_std", "centroid_mean", "centroid_std"],
        "classes": sorted(set(labels)),
        "trainingExamples": len(train_indices),
        "validation": {"examples": len(validation_indices), "actorsHeldOut": sorted(set(groups[i] for i in validation_indices)), "accuracy": round(accuracy, 4), "balancedAccuracy": round(balanced_accuracy, 4)},
        "labelSemantics": "acted_emotion_not_interview_quality",
        "model": model,
    }
    if args.publish and balanced_accuracy < 0.45:
        raise SystemExit(f"PUBLISH_BLOCKED_VALIDATION_BALANCED_ACCURACY:{balanced_accuracy:.4f}<0.45")
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, output)
    print(json.dumps({key: value for key, value in artifact.items() if key != "model"}, default=str))


if __name__ == "__main__":
    main()
