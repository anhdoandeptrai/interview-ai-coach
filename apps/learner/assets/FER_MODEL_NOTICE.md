# Bundled facial-expression model

- Asset: `fer7_emotion_model_quantized.tflite`
- Provenance: `fer` 25.10.3 Python distribution, model `emotion_model_quantized.tflite`
- Upstream project: https://github.com/justinshenk/fer
- Model lineage: https://github.com/oarriaga/face_classification
- Model license notice: see [FER_MODEL_LICENSE.txt](FER_MODEL_LICENSE.txt)
- SHA-256: `65e3961bb68f497bd02a8d075da8409364db90004edb80c0c6cb15647c4de559`
- Input: one 64×64 grayscale face crop, normalized to `[-1, 1]`
- Output order: angry, disgust, fear, happy, sad, surprise, neutral

The model estimates visible facial patterns; it does not establish a person's
internal emotional state. A low-confidence result is reported as “uncertain”.
The frame and face crop are processed in memory on the device and are not
uploaded. The seven-class result distribution is sent only as an aggregate
coaching summary when the learner finishes the practice session.

This is a compact FER2013-derived model and should be treated as an imperfect
coaching signal, not as a reliable psychological or personality assessment.
