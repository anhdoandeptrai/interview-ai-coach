import 'package:camera/camera.dart';
import 'package:tflite_flutter/tflite_flutter.dart';

import 'facial_expression.dart';

abstract interface class RealtimeExpressionClassifier {
  bool get isReady;
  Future<void> load();
  Future<FacialExpressionPrediction> classify(
    CameraImage image,
    FaceRegion? faceRegion,
  );
  Future<void> dispose();
}

class LocalTfliteExpressionClassifier implements RealtimeExpressionClassifier {
  LocalTfliteExpressionClassifier({required this.clockwiseRotationDegrees});

  static const assetPath = 'assets/fer7_emotion_model_quantized.tflite';
  static const modelVersion = 'fer-fer2013-quantized.v1';
  static const inputWidth = 64;
  static const inputHeight = 64;

  final int clockwiseRotationDegrees;
  Interpreter? _interpreter;

  @override
  bool get isReady => _interpreter != null;

  @override
  Future<void> load() async {
    if (isReady) return;
    final interpreter = await Interpreter.fromAsset(assetPath);
    final inputs = interpreter.getInputTensors();
    final outputs = interpreter.getOutputTensors();
    if (inputs.length != 1 ||
        outputs.length != 1 ||
        inputs.first.shape.join(',') != '1,64,64,1' ||
        outputs.first.numElements() != ferModelClassOrder.length) {
      interpreter.close();
      throw StateError(
          'The bundled expression model has an unsupported shape.');
    }
    _interpreter = interpreter;
  }

  @override
  Future<FacialExpressionPrediction> classify(
    CameraImage image,
    FaceRegion? faceRegion,
  ) async {
    final interpreter = _interpreter;
    if (interpreter == null || faceRegion == null || !faceRegion.isValid) {
      return FacialExpressionPrediction.uncertain;
    }

    final grayscale =
        ExpressionImagePreprocessor.grayscaleFromCameraImage(image);
    final normalized = ExpressionImagePreprocessor.resizeFaceCrop(
      grayscale: grayscale,
      width: image.width,
      height: image.height,
      region: faceRegion,
      clockwiseRotationDegrees: clockwiseRotationDegrees,
      outputSize: inputWidth,
    );
    final inputTensor = interpreter.getInputTensors().first;
    final outputTensor = interpreter.getOutputTensors().first;
    final input = _inputTensorValue(normalized, inputTensor);
    final inputShape = Tensor.computeShapeOf(input);
    if (!_sameShape(inputShape, inputTensor.shape)) {
      throw StateError(
        'Expression model input shape mismatch: '
        'expected ${inputTensor.shape}, received $inputShape.',
      );
    }
    final output = _emptyOutput(outputTensor);

    interpreter.run(input, output);
    final rawScores = (output as List).first as List;
    final scores = <double>[
      for (var index = 0; index < rawScores.length; index++)
        _dequantize(rawScores[index], outputTensor),
    ];
    return facialExpressionPredictionFromScores(scores);
  }

  Object _inputTensorValue(List<double> normalized, Tensor tensor) {
    final params = tensor.params;
    return [
      [
        for (var y = 0; y < inputHeight; y++)
          [
            for (var x = 0; x < inputWidth; x++)
              [
                _quantize(normalized[y * inputWidth + x], tensor, params),
              ],
          ],
      ],
    ];
  }

  bool _sameShape(List<int> actual, List<int> expected) {
    if (actual.length != expected.length) return false;
    for (var index = 0; index < actual.length; index++) {
      if (actual[index] != expected[index]) return false;
    }
    return true;
  }

  Object _quantize(double value, Tensor tensor, QuantizationParams params) {
    switch (tensor.type) {
      case TensorType.float32:
        return value;
      case TensorType.uint8:
        if (params.scale <= 0) throw StateError('Invalid model input scale.');
        return (value / params.scale + params.zeroPoint).round().clamp(0, 255);
      case TensorType.int8:
        if (params.scale <= 0) throw StateError('Invalid model input scale.');
        return (value / params.scale + params.zeroPoint)
            .round()
            .clamp(-128, 127);
      default:
        throw StateError(
            'Unsupported expression model input type: ${tensor.type}');
    }
  }

  Object _emptyOutput(Tensor tensor) {
    final count = tensor.numElements();
    return switch (tensor.type) {
      TensorType.float32 => [List<double>.filled(count, 0)],
      TensorType.uint8 => [List<int>.filled(count, 0)],
      TensorType.int8 => [List<int>.filled(count, 0)],
      _ => throw StateError(
          'Unsupported expression model output type: ${tensor.type}',
        ),
    };
  }

  double _dequantize(Object value, Tensor tensor) {
    if (tensor.type == TensorType.float32) return (value as num).toDouble();
    final params = tensor.params;
    if (params.scale <= 0) throw StateError('Invalid model output scale.');
    return ((value as num).toDouble() - params.zeroPoint) * params.scale;
  }

  @override
  Future<void> dispose() async {
    final interpreter = _interpreter;
    if (interpreter != null) {
      interpreter.close();
      _interpreter = null;
    }
  }
}
