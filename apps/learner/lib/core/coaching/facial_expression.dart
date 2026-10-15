import 'dart:math' as math;
import 'dart:typed_data';

import 'package:camera/camera.dart';

enum FacialExpression { angry, disgust, fear, happy, sad, surprise, neutral }

const ferModelClassOrder = [
  FacialExpression.angry,
  FacialExpression.disgust,
  FacialExpression.fear,
  FacialExpression.happy,
  FacialExpression.sad,
  FacialExpression.surprise,
  FacialExpression.neutral,
];

class FacialExpressionPrediction {
  const FacialExpressionPrediction({
    required this.expression,
    required this.confidence,
  });

  static const uncertain = FacialExpressionPrediction(
    expression: null,
    confidence: 0,
  );

  static const confidenceThreshold = 0.45;

  final FacialExpression? expression;
  final double confidence;

  bool get isConfident =>
      expression != null && confidence >= confidenceThreshold;
}

FacialExpressionPrediction facialExpressionPredictionFromScores(
  List<double> scores, {
  double confidenceThreshold = FacialExpressionPrediction.confidenceThreshold,
}) {
  if (scores.length != ferModelClassOrder.length ||
      scores.any((score) => !score.isFinite)) {
    return FacialExpressionPrediction.uncertain;
  }

  final looksLikeProbabilities = scores
          .every((score) => score >= 0 && score <= 1) &&
      (scores.fold<double>(0, (sum, score) => sum + score) - 1).abs() < 0.15;
  List<double> probabilities;
  if (looksLikeProbabilities) {
    probabilities = scores;
  } else {
    final maxScore = scores.reduce(math.max);
    final exponents =
        scores.map((score) => math.exp(score - maxScore)).toList();
    final total = exponents.fold<double>(0, (sum, score) => sum + score);
    if (!total.isFinite || total <= 0) {
      return FacialExpressionPrediction.uncertain;
    }
    probabilities = exponents.map((score) => score / total).toList();
  }

  var bestIndex = 0;
  for (var index = 1; index < probabilities.length; index++) {
    if (probabilities[index] > probabilities[bestIndex]) bestIndex = index;
  }
  final confidence = probabilities[bestIndex].clamp(0.0, 1.0).toDouble();
  return FacialExpressionPrediction(
    expression: confidence >= confidenceThreshold
        ? ferModelClassOrder[bestIndex]
        : null,
    confidence: confidence,
  );
}

class FaceRegion {
  const FaceRegion({
    required this.left,
    required this.top,
    required this.width,
    required this.height,
  });

  /// Face bounds normalized to the upright image, with a top-left origin.
  final double left;
  final double top;
  final double width;
  final double height;

  bool get isValid =>
      left.isFinite &&
      top.isFinite &&
      width.isFinite &&
      height.isFinite &&
      width > 0 &&
      height > 0;
}

class FacialExpressionSummary {
  const FacialExpressionSummary({
    required this.distribution,
    required this.sampleCount,
    required this.meanConfidence,
    required this.modelVersion,
  });

  final Map<FacialExpression, double> distribution;
  final int sampleCount;
  final double meanConfidence;
  final String modelVersion;

  Map<String, dynamic> toJson() => {
        'distribution': {
          for (final expression in FacialExpression.values)
            expression.name: distribution[expression] ?? 0,
        },
        'sampleCount': sampleCount,
        'meanConfidence': meanConfidence,
        'modelVersion': modelVersion,
      };
}

/// Keeps the live label from jumping between classes on adjacent frames.
/// A missing face clears the result immediately; short low-confidence dips
/// retain the last confident label so normal frame-to-frame score variation
/// does not make the UI flicker.
class FacialExpressionSmoother {
  FacialExpressionSmoother(
      {this.windowSize = 5, this.uncertainGraceFrames = 3});

  final int windowSize;
  final int uncertainGraceFrames;
  final List<FacialExpressionPrediction> _window = [];
  FacialExpressionPrediction _current = FacialExpressionPrediction.uncertain;
  int _uncertainStreak = 0;

  FacialExpressionPrediction add(FacialExpressionPrediction? prediction) {
    if (prediction == null) {
      _window.clear();
      _uncertainStreak = 0;
      _current = FacialExpressionPrediction.uncertain;
      return _current;
    }
    if (!prediction.isConfident) {
      _uncertainStreak += 1;
      if (_uncertainStreak >= uncertainGraceFrames) {
        _window.clear();
        _current = FacialExpressionPrediction.uncertain;
      }
      return _current;
    }

    _uncertainStreak = 0;
    _window.add(prediction);
    if (_window.length > windowSize) _window.removeAt(0);

    final counts = <FacialExpression, int>{};
    final confidenceTotals = <FacialExpression, double>{};
    for (final item in _window) {
      final expression = item.expression!;
      counts[expression] = (counts[expression] ?? 0) + 1;
      confidenceTotals[expression] =
          (confidenceTotals[expression] ?? 0) + item.confidence;
    }

    var winner = prediction.expression!;
    for (final candidate in counts.keys) {
      final candidateCount = counts[candidate]!;
      final winnerCount = counts[winner]!;
      final candidateConfidence = confidenceTotals[candidate]! / candidateCount;
      final winnerConfidence = confidenceTotals[winner]! / winnerCount;
      final tiesCurrent =
          candidateCount == winnerCount && _current.expression == candidate;
      if (candidateCount > winnerCount ||
          (candidateCount == winnerCount &&
              (tiesCurrent || candidateConfidence > winnerConfidence))) {
        winner = candidate;
      }
    }
    _current = FacialExpressionPrediction(
      expression: winner,
      confidence: confidenceTotals[winner]! / counts[winner]!,
    );
    return _current;
  }
}

/// Pure in-memory camera-frame preprocessing for the bundled FER TFLite model.
/// The frame and resulting face crop are never written to disk or sent to an API.
class ExpressionImagePreprocessor {
  static Uint8List grayscaleFromCameraImage(CameraImage image) {
    if (image.planes.isEmpty) {
      throw const FormatException('Camera frame has no image planes');
    }
    final plane = image.planes.first;
    final rowStride = plane.bytesPerRow;
    final pixelStride = plane.bytesPerPixel ?? 1;
    final isBgra = image.format.group == ImageFormatGroup.bgra8888;
    final bytes = plane.bytes;
    final result = Uint8List(image.width * image.height);

    for (var y = 0; y < image.height; y++) {
      for (var x = 0; x < image.width; x++) {
        final offset = y * rowStride + x * pixelStride;
        if (offset >= bytes.length) {
          throw const FormatException('Invalid camera plane stride');
        }
        if (!isBgra) {
          result[y * image.width + x] = bytes[offset];
          continue;
        }
        if (offset + 2 >= bytes.length) {
          throw const FormatException('Invalid BGRA camera plane');
        }
        final blue = bytes[offset];
        final green = bytes[offset + 1];
        final red = bytes[offset + 2];
        result[y * image.width + x] =
            (0.114 * blue + 0.587 * green + 0.299 * red).round();
      }
    }
    return result;
  }

  /// Returns a [64 x 64] grayscale face crop normalized to [-1, 1].
  static Float32List resizeFaceCrop({
    required Uint8List grayscale,
    required int width,
    required int height,
    required FaceRegion region,
    required int clockwiseRotationDegrees,
    int outputSize = 64,
  }) {
    if (width <= 0 || height <= 0 || grayscale.length < width * height) {
      throw const FormatException('Invalid grayscale frame dimensions');
    }
    if (!region.isValid) throw const FormatException('Invalid face bounds');

    final rotation = ((clockwiseRotationDegrees % 360) + 360) % 360;
    if (rotation % 90 != 0) {
      throw ArgumentError.value(
        clockwiseRotationDegrees,
        'clockwiseRotationDegrees',
        'Must be a multiple of 90 degrees',
      );
    }
    final uprightWidth = rotation == 90 || rotation == 270 ? height : width;
    final uprightHeight = rotation == 90 || rotation == 270 ? width : height;

    final faceLeft = region.left.clamp(0.0, 1.0) * uprightWidth;
    final faceTop = region.top.clamp(0.0, 1.0) * uprightHeight;
    final faceWidth = region.width.clamp(0.0, 1.0) * uprightWidth;
    final faceHeight = region.height.clamp(0.0, 1.0) * uprightHeight;
    final side = math.max(faceWidth, faceHeight) * 1.15;
    if (side < 1) throw const FormatException('Face bounds are too small');
    final centerX = faceLeft + faceWidth / 2;
    final centerY = faceTop + faceHeight / 2;
    final cropLeft = (centerX - side / 2).clamp(0.0, uprightWidth - 1.0);
    final cropTop = (centerY - side / 2).clamp(0.0, uprightHeight - 1.0);
    final cropRight = (centerX + side / 2).clamp(cropLeft + 1, uprightWidth);
    final cropBottom = (centerY + side / 2).clamp(cropTop + 1, uprightHeight);
    final cropWidth = cropRight - cropLeft;
    final cropHeight = cropBottom - cropTop;

    int pixelAt(int x, int y) {
      final sourceX = switch (rotation) {
        90 => y,
        180 => width - 1 - x,
        270 => width - 1 - y,
        _ => x,
      };
      final sourceY = switch (rotation) {
        90 => height - 1 - x,
        180 => height - 1 - y,
        270 => x,
        _ => y,
      };
      return grayscale[sourceY * width + sourceX];
    }

    final output = Float32List(outputSize * outputSize);
    for (var y = 0; y < outputSize; y++) {
      final sampleY = (cropTop + (y + 0.5) * cropHeight / outputSize - 0.5)
          .clamp(0.0, uprightHeight - 1.0);
      final y0 = sampleY.floor();
      final y1 = math.min(y0 + 1, uprightHeight - 1);
      final fy = sampleY - y0;
      for (var x = 0; x < outputSize; x++) {
        final sampleX = (cropLeft + (x + 0.5) * cropWidth / outputSize - 0.5)
            .clamp(0.0, uprightWidth - 1.0);
        final x0 = sampleX.floor();
        final x1 = math.min(x0 + 1, uprightWidth - 1);
        final fx = sampleX - x0;
        final top = pixelAt(x0, y0) * (1 - fx) + pixelAt(x1, y0) * fx;
        final bottom = pixelAt(x0, y1) * (1 - fx) + pixelAt(x1, y1) * fx;
        final grayscaleValue = top * (1 - fy) + bottom * fy;
        output[y * outputSize + x] = grayscaleValue / 127.5 - 1;
      }
    }
    return output;
  }
}
