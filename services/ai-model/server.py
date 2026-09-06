"""Private model service for reviewed Interview AI Coach artifacts.

The service intentionally returns the same JSON contract consumed by the
worker. It never falls back to fabricated emotion/eye-contact values: a media
request is marked INSUFFICIENT_DATA until a trained artifact is present.
"""

from __future__ import annotations

import os
import tempfile
from pathlib import Path
from typing import Any
from urllib.request import urlopen

import joblib
import numpy as np
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="Interview AI Coach model service", version="1.0.0")
MODEL_DIR = Path(os.getenv("MODEL_DIR", "/models"))
API_KEY = os.getenv("MODEL_SERVICE_API_KEY", "")
MEDIA_TARGETS = {
    "speakingRateWpm",
    "pauseRatio",
    "fillerRate",
    "eyeContactRatio",
    "headPoseStability",
    "expressionRange",
}


class AiRequest(BaseModel):
    task: str
    model: str | None = None
    input: dict[str, Any] = Field(default_factory=dict)


def authorize(authorization: str | None) -> None:
    if API_KEY and authorization != f"Bearer {API_KEY}":
        raise HTTPException(status_code=401, detail="Invalid model service key")


def artifact_state(name: str, required_targets: set[str] | None = None) -> dict[str, Any]:
    path = MODEL_DIR / name
    if not path.exists():
        return {"status": "PENDING", "reason": "ARTIFACT_MISSING"}
    try:
        artifact = joblib.load(path)
    except Exception:
        return {"status": "PENDING", "reason": "ARTIFACT_UNREADABLE"}
    if not isinstance(artifact, dict):
        return {"status": "PENDING", "reason": "ARTIFACT_INVALID"}
    status = str(artifact.get("status", "PENDING"))
    if status != "PUBLISHED":
        return {"status": status, "reason": "ARTIFACT_NOT_PUBLISHED", "artifact": artifact}
    if required_targets and not required_targets.issubset(set(artifact.get("targetNames", []))):
        return {"status": "PENDING", "reason": "ARTIFACT_TARGET_SCHEMA_INVALID", "artifact": artifact}
    return {"status": "PUBLISHED", "reason": "ARTIFACT_READY", "artifact": artifact}


def load_artifact(name: str, required_targets: set[str] | None = None) -> dict[str, Any] | None:
    state = artifact_state(name, required_targets)
    return state.get("artifact") if state.get("status") == "PUBLISHED" else None


def text_features(text: str) -> np.ndarray:
    normalized = " ".join(text.split())
    sentences = [item for item in normalized.replace("!", ".").replace("?", ".").split(".") if item.strip()]
    return np.array([
        min(len(normalized) / 1600.0, 1.0),
        float(any(word in normalized.lower() for word in ("built", "created", "designed", "implemented", "measured", "xây dựng", "thiết kế", "triển khai"))),
        min(len(sentences) / 5.0, 1.0),
        min(sum(character.isdigit() for character in normalized) / 8.0, 1.0),
    ], dtype=float)


def evaluate_answer(payload: dict[str, Any]) -> dict[str, Any]:
    answers = payload.get("answers", [])
    artifact = load_artifact("content.joblib")
    predictions: list[float] = []
    for answer in answers:
        response = str(answer.get("response", ""))
        if artifact:
            vector = text_features(response).reshape(1, -1)
            predictions.append(float(artifact["model"].predict(vector)[0]))
        else:
            predictions.append(0.0)
    score = round(max(0.0, min(100.0, sum(predictions) / max(len(predictions), 1))))
    if not artifact:
        return {
            "score": 0,
            "scoreVersion": "learned-content.unavailable",
            "breakdown": [],
            "summary": "A published content model is required before learned scoring is enabled.",
            "strengths": [],
            "improvements": ["Collect and review labeled answers, then publish a validated model artifact."],
        }
    return {
        "score": score,
        "scoreVersion": artifact["modelVersion"],
        "breakdown": [{"key": "learned-content", "label": "Learned content model", "score": score, "weight": 100, "evidence": f"Predicted by {artifact['modelVersion']} from {artifact['trainingExamples']} reviewed examples."}],
        "summary": f"Published model {artifact['modelVersion']} evaluated {len(answers)} answers.",
        "strengths": ["The published model detected answer signals learned from reviewed examples."] if score >= 70 else [],
        "improvements": ["Add specific evidence, structure and measurable outcomes."] if score < 70 else [],
    }


def generate_questions(payload: dict[str, Any]) -> dict[str, Any]:
    context = " ".join(str(payload.get("context", "")).split())
    mode = str(payload.get("mode", "INTERVIEW"))
    count = max(1, min(10, int(payload.get("count", 5))))
    words = [word.strip(".,;:()[]{}") for word in context.split() if len(word.strip(".,;:()[]{}")) >= 4]
    focus = ", ".join(dict.fromkeys(words[:3])) or "your projects"
    if mode == "PRESENTATION":
        prompts = [
            (f"Open a presentation about {focus} with a clear value proposition for the audience.", "opening", "EASY"),
            (f"Explain the core idea of {focus} with one concrete example and one visual anchor.", "storytelling", "MEDIUM"),
            (f"Present a difficult trade-off in {focus} and defend your recommendation.", "clarity", "HARD"),
            (f"Transition from the problem to your proposed solution for {focus} in under 30 seconds.", "structure", "MEDIUM"),
            (f"Close your {focus} presentation with a memorable takeaway and a specific next action.", "closing", "EASY"),
            (f"Answer a skeptical audience question about {focus} while staying evidence-based.", "q-and-a", "HARD"),
        ]
    else:
        prompts = [
            (f"Using your experience with {focus}, describe an important decision and defend the trade-off.", "experience", "MEDIUM"),
            (f"Walk through a concrete problem related to {focus}: context, action and result.", "problem-solving", "MEDIUM"),
            (f"How would you improve the reliability or security of a project involving {focus}?", "architecture", "HARD"),
            (f"Tell us about difficult feedback on work similar to {focus}. What did you change?", "behavioral", "EASY"),
            (f"Which measurable outcome would prove that your work on {focus} was successful?", "impact", "MEDIUM"),
            (f"Explain one idea from {focus} to a non-technical stakeholder in under two minutes.", "communication", "EASY"),
        ]
    return {"questions": [{"prompt": prompts[index % len(prompts)][0], "category": prompts[index % len(prompts)][1], "difficulty": prompts[index % len(prompts)][2]} for index in range(count)]}


def extract_media_features(payload: dict[str, Any]) -> dict[str, float]:
    """Extract conservative, reproducible signal features from a signed object URL.

    Rich face/emotion models are intentionally separate artifacts. This stage
    only creates inputs for a reviewed model and never labels emotion itself.
    """
    url = payload.get("mediaUrl")
    if not isinstance(url, str) or not url.startswith("http"):
        raise ValueError("MEDIA_URL_REQUIRED")
    with urlopen(url, timeout=60) as response:
        data = response.read(50 * 1024 * 1024 + 1)
    if len(data) > 50 * 1024 * 1024:
        raise ValueError("MEDIA_TOO_LARGE")
    features: dict[str, float] = {
        "file_size_mb": len(data) / (1024 * 1024),
        "has_mp4_container": float(b"ftyp" in data[:512]),
        "has_wave_container": float(data[:4] == b"RIFF" and data[8:12] == b"WAVE"),
    }
    modality = str(payload.get("modality", "VIDEO"))
    if modality == "AUDIO":
        try:
            import librosa  # type: ignore
            suffix = ".wav" if str(payload.get("mime", "")).endswith("wav") else ".audio"
            with tempfile.NamedTemporaryFile(suffix=suffix) as audio_file:
                audio_file.write(data)
                audio_file.flush()
                signal, sample_rate = librosa.load(audio_file.name, sr=None, mono=True, duration=120)
                rms = librosa.feature.rms(y=signal)[0]
                zcr = librosa.feature.zero_crossing_rate(signal)[0]
                centroid = librosa.feature.spectral_centroid(y=signal, sr=sample_rate)[0]
                features["audio_duration_seconds"] = float(len(signal) / max(sample_rate, 1))
                features["audio_rms_mean"] = float(np.mean(rms))
                features["audio_rms_std"] = float(np.std(rms))
                features["audio_zcr_mean"] = float(np.mean(zcr))
                features["audio_spectral_centroid_mean"] = float(np.mean(centroid))
        except Exception:
            features.update({"audio_duration_seconds": 0.0, "audio_rms_mean": 0.0, "audio_rms_std": 0.0, "audio_zcr_mean": 0.0, "audio_spectral_centroid_mean": 0.0})
    try:
        import cv2  # type: ignore
        with tempfile.NamedTemporaryFile(suffix=".mp4") as media_file:
            media_file.write(data)
            media_file.flush()
            capture = cv2.VideoCapture(media_file.name)
            frame_count = float(capture.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
            fps = float(capture.get(cv2.CAP_PROP_FPS) or 0)
            features["video_duration_seconds"] = frame_count / fps if fps > 0 else 0.0
            features["video_fps"] = fps
            face_detector = cv2.CascadeClassifier(str(Path(cv2.data.haarcascades) / "haarcascade_frontalface_default.xml"))
            sampled = 0
            faces = 0
            centers: list[float] = []
            while sampled < 30:
                ok, frame = capture.read()
                if not ok:
                    break
                sampled += 1
                grayscale = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                detected = face_detector.detectMultiScale(grayscale, scaleFactor=1.1, minNeighbors=4)
                if len(detected):
                    faces += 1
                    largest = max(detected, key=lambda item: item[2] * item[3])
                    centers.append(float((largest[0] + largest[2] / 2) / max(frame.shape[1], 1)))
            features["video_face_presence_ratio"] = faces / max(sampled, 1)
            features["video_face_center_stability"] = max(0.0, 1.0 - float(np.std(centers))) if centers else 0.0
            capture.release()
    except Exception:
        features.update({"video_duration_seconds": 0.0, "video_fps": 0.0, "video_face_presence_ratio": 0.0, "video_face_center_stability": 0.0})
    return features


def extract_emotion_features(payload: dict[str, Any]) -> np.ndarray:
    """Extract the feature vector used by the isolated RAVDESS artifact."""
    url = payload.get("mediaUrl")
    if not isinstance(url, str) or not url.startswith("http"):
        raise ValueError("MEDIA_URL_REQUIRED")
    import librosa  # type: ignore

    with urlopen(url, timeout=60) as response:
        data = response.read(50 * 1024 * 1024 + 1)
    if len(data) > 50 * 1024 * 1024:
        raise ValueError("MEDIA_TOO_LARGE")
    with tempfile.NamedTemporaryFile(suffix=".wav") as audio_file:
        audio_file.write(data)
        audio_file.flush()
        signal, sample_rate = librosa.load(audio_file.name, sr=16_000, mono=True, duration=12)
    if signal.size == 0:
        raise ValueError("EMPTY_AUDIO")
    mfcc = librosa.feature.mfcc(y=signal, sr=sample_rate, n_mfcc=13)
    rms = librosa.feature.rms(y=signal)[0]
    zcr = librosa.feature.zero_crossing_rate(signal)[0]
    centroid = librosa.feature.spectral_centroid(y=signal, sr=sample_rate)[0]
    return np.concatenate([
        np.mean(mfcc, axis=1),
        np.std(mfcc, axis=1),
        np.array([np.mean(rms), np.std(rms), np.mean(zcr), np.std(zcr), np.mean(centroid), np.std(centroid)]),
    ]).reshape(1, -1)


def classify_emotion(payload: dict[str, Any]) -> dict[str, Any]:
    """Experimental only: acted-emotion prediction, never a quality score."""
    artifact = load_artifact("ravdess-emotion.joblib")
    if not artifact:
        return {"status": "INSUFFICIENT_DATA", "reason": "PUBLISHED_RAVDESS_MODEL_NOT_CONFIGURED", "labelSemantics": "acted_emotion_not_interview_quality"}
    features = extract_emotion_features(payload)
    probabilities = artifact["model"].predict_proba(features)[0]
    classes = list(artifact["model"].classes_)
    ranked = sorted(({"label": label, "probability": float(probability)} for label, probability in zip(classes, probabilities)), key=lambda item: item["probability"], reverse=True)
    return {"status": "READY", "modelVersion": artifact["modelVersion"], "labelSemantics": artifact["labelSemantics"], "topEmotion": ranked[0], "probabilities": ranked, "confidence": ranked[0]["probability"]}


def analyze_media(payload: dict[str, Any]) -> dict[str, Any]:
    state = artifact_state("media.joblib", MEDIA_TARGETS)
    artifact = state.get("artifact") if state.get("status") == "PUBLISHED" else None
    if not artifact:
        return {
            "status": "INSUFFICIENT_DATA",
            "reason": state["reason"],
            "modelStatus": state["status"],
            "featureSetVersion": "media-features.v1",
            "confidence": 0,
            "voice": None,
            "nonVerbal": None,
        }
    features = extract_media_features(payload)
    vector = np.array([[features.get(name, 0.0) for name in artifact["featureNames"]]], dtype=float)
    prediction = artifact["model"].predict(vector)[0]
    targets = artifact["targetNames"]
    values = {target: float(max(0.0, min(240.0 if target == "speakingRateWpm" else 1.0, value))) for target, value in zip(targets, prediction)}
    return {
        "status": "READY",
        "reason": "PUBLISHED_MEDIA_MODEL",
        "featureSetVersion": artifact["featureSetVersion"],
        "confidence": float(artifact.get("validation", {}).get("confidence", 0.0)),
        "voice": {key: values.get(key) for key in ("speakingRateWpm", "pauseRatio", "fillerRate")},
        "nonVerbal": {key: values.get(key) for key in ("eyeContactRatio", "headPoseStability", "expressionRange")},
    }


@app.get("/health")
def health() -> dict[str, Any]:
    content = artifact_state("content.joblib")
    media = artifact_state("media.joblib", MEDIA_TARGETS)
    ravdess = artifact_state("ravdess-emotion.joblib")
    return {
        "status": "ok",
        "contentModel": content["status"] == "PUBLISHED",
        "mediaModel": media["status"] == "PUBLISHED",
        "ravdessEmotionModel": ravdess["status"] == "PUBLISHED",
        "releases": {
            "content": {key: value for key, value in content.items() if key != "artifact"},
            "media": {key: value for key, value in media.items() if key != "artifact"},
            "ravdessEmotion": {key: value for key, value in ravdess.items() if key != "artifact"},
        },
    }


@app.post("/ai")
def ai(request: AiRequest, authorization: str | None = Header(default=None)) -> dict[str, Any]:
    authorize(authorization)
    if request.task == "question-generation":
        result = generate_questions(request.input)
    elif request.task == "answer-evaluation":
        result = evaluate_answer(request.input)
    elif request.task == "media-analysis":
        result = analyze_media(request.input)
    elif request.task == "media-feature-extraction":
        result = {"status": "READY", "featureSetVersion": "media-features.v1", "features": extract_media_features(request.input)}
    elif request.task == "emotion-classification":
        result = classify_emotion(request.input)
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported task: {request.task}")
    return {"model": request.model or "interview-coach-learned-v1", "result": result, "usage": {"inputTokens": 0, "outputTokens": 0}, "estimatedCostMicros": 0}
