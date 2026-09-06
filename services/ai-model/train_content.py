"""Train and publish a small interpretable content model from reviewed NDJSON.

Input rows must contain type=answer_label (or type=answer), response, score and
learnerRef. The artifact is deliberately CANDIDATE until --publish is passed.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import joblib
import numpy as np
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error

FEATURE_NAMES = ["response_length", "evidence", "structure", "specificity"]


def features(text: str) -> list[float]:
    normalized = " ".join(text.split())
    sentences = [item for item in normalized.replace("!", ".").replace("?", ".").split(".") if item.strip()]
    return [
        min(len(normalized) / 1600.0, 1.0),
        float(any(word in normalized.lower() for word in ("built", "created", "designed", "implemented", "measured", "xây dựng", "thiết kế", "triển khai"))),
        min(len(sentences) / 5.0, 1.0),
        min(sum(character.isdigit() for character in normalized) / 8.0, 1.0),
    ]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    rows = [json.loads(line) for line in Path(args.input).read_text().splitlines() if line.strip()]
    examples = [row for row in rows if row.get("type") in ("answer", "answer_label") and isinstance(row.get("response"), str) and isinstance(row.get("score", row.get("humanScore")), (int, float))]
    groups = sorted({row.get("learnerRef", row.get("exampleId", "unknown")) for row in examples})
    if len(examples) < 20 or len(groups) < 5:
        raise SystemExit(f"Need at least 20 labeled answers from 5 learner groups; got {len(examples)} answers / {len(groups)} groups")
    validation_groups = set(groups[::5])
    train = [row for row in examples if row.get("learnerRef", row.get("exampleId")) not in validation_groups]
    validation = [row for row in examples if row.get("learnerRef", row.get("exampleId")) in validation_groups]
    model = Ridge(alpha=1.0)
    model.fit(np.array([features(row["response"]) for row in train]), np.array([row.get("score", row.get("humanScore")) for row in train]))
    predictions = np.clip(model.predict(np.array([features(row["response"]) for row in validation])), 0, 100)
    labels = np.array([row.get("score", row.get("humanScore")) for row in validation])
    mae = float(mean_absolute_error(labels, predictions))
    rmse = float(mean_squared_error(labels, predictions) ** 0.5)
    if args.publish and mae > 20:
        raise SystemExit(f"PUBLISH_BLOCKED_VALIDATION_MAE:{mae:.4f}>20")
    artifact = {
        "status": "PUBLISHED" if args.publish else "CANDIDATE",
        "modelVersion": "learned-content.ridge.v1",
        "datasetVersion": rows[0].get("datasetVersion", "labeled.v1"),
        "featureSetVersion": "content-features.v2",
        "trainingExamples": len(examples),
        "learnerGroups": len(groups),
        "featureNames": FEATURE_NAMES,
        "model": model,
        "validation": {"examples": len(validation), "mae": round(mae, 4), "rmse": round(rmse, 4), "confidence": max(0.0, min(1.0, 1.0 - mae / 100.0))},
    }
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, args.output)
    print(json.dumps({key: value for key, value in artifact.items() if key != "model"}, default=str))


if __name__ == "__main__":
    main()
