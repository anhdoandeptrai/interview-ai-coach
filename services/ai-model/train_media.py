"""Train voice/vision regression targets from human-labeled media features."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.multioutput import MultiOutputRegressor
from sklearn.metrics import mean_absolute_error


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    rows = [json.loads(line) for line in Path(args.input).read_text().splitlines() if line.strip() and json.loads(line).get("type") == "media_label"]
    if len(rows) < 30:
        raise SystemExit(f"Need at least 30 labeled media examples; got {len(rows)}")
    feature_names = sorted({name for row in rows for name in row["features"]})
    target_names = sorted({name for row in rows for name in row["labels"]})
    matrix = np.array([[float(row["features"].get(name, 0.0)) for name in feature_names] for row in rows])
    targets = np.array([[float(row["labels"].get(name, 0.0)) for name in target_names] for row in rows])
    split = max(5, int(len(rows) * 0.2))
    model = MultiOutputRegressor(RandomForestRegressor(n_estimators=120, random_state=42, min_samples_leaf=2))
    model.fit(matrix[:-split], targets[:-split])
    predictions = np.clip(model.predict(matrix[-split:]), 0, 1)
    mae = float(mean_absolute_error(targets[-split:], predictions))
    if args.publish and mae > 0.2:
        raise SystemExit(f"PUBLISH_BLOCKED_VALIDATION_MAE:{mae:.4f}>0.2")
    artifact = {
        "status": "PUBLISHED" if args.publish else "CANDIDATE",
        "modelVersion": "learned-media.random-forest.v1",
        "datasetVersion": rows[0].get("datasetVersion", "media-labeled.v1"),
        "featureSetVersion": "media-features.v1",
        "featureNames": feature_names,
        "targetNames": target_names,
        "trainingExamples": len(rows),
        "model": model,
        "validation": {"examples": split, "mae": round(mae, 4), "confidence": max(0.0, min(1.0, 1.0 - mae))},
    }
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, args.output)
    print(json.dumps({key: value for key, value in artifact.items() if key != "model"}, default=str))


if __name__ == "__main__":
    main()
