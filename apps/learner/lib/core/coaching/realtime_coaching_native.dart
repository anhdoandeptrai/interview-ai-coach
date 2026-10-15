import 'dart:async';
import 'dart:io';

import 'package:camera/camera.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:google_mlkit_face_detection/google_mlkit_face_detection.dart';

import 'facial_expression.dart';
import 'local_expression_classifier.dart';
import 'realtime_coaching_types.dart';

RealtimeCoachingEngine createRealtimeCoachingEngine({
  required dynamic camera,
  required dynamic cameraDescription,
}) =>
    _NativeRealtimeCoachingEngine(
      camera: camera as CameraController,
      cameraDescription: cameraDescription as CameraDescription,
    );

class _NativeRealtimeCoachingEngine implements RealtimeCoachingEngine {
  _NativeRealtimeCoachingEngine({
    required this.camera,
    required CameraDescription cameraDescription,
  })  : _faceAnalyzer = _NativeRealtimeFaceAnalyzer(
          cameraDescription: cameraDescription,
        ),
        _expressionClassifier = LocalTfliteExpressionClassifier(
          clockwiseRotationDegrees:
              Platform.isIOS ? 90 : cameraDescription.sensorOrientation,
        ),
        _speechAnalyzer = DefaultRealtimeSpeechAnalyzer(),
        _metrics = DefaultCoachingMetricsAggregator();

  final CameraController camera;
  final RealtimeFaceAnalyzer _faceAnalyzer;
  final RealtimeExpressionClassifier _expressionClassifier;
  final RealtimeSpeechAnalyzer _speechAnalyzer;
  final CoachingMetricsAggregator _metrics;
  final CoachingEventBuffer _events = CoachingEventBuffer();
  final StreamController<FacialExpressionPrediction> _expressionEvents =
      StreamController<FacialExpressionPrediction>.broadcast();
  final FacialExpressionSmoother _expressionSmoother =
      FacialExpressionSmoother();
  DateTime _lastFrameAt = DateTime.fromMillisecondsSinceEpoch(0);
  DateTime _lastFeedbackAt = DateTime.fromMillisecondsSinceEpoch(0);
  double? _previousYaw;
  double? _previousPitch;
  bool _running = false;
  bool _disposed = false;
  bool _frameInFlight = false;
  bool _reportedClassificationError = false;
  bool _reportedFrameError = false;
  Future<void>? _starting;
  Future<void>? _disposing;

  @override
  Stream<String> get feedback => _events.feedback;

  @override
  Stream<FacialExpressionPrediction> get expressions =>
      _expressionEvents.stream;

  @override
  bool get isRunning => _running;

  @override
  Future<void> start() {
    if (_running || _disposed) return Future<void>.value();
    final pending = _starting;
    if (pending != null) return pending;
    final operation = _start();
    _starting = operation;
    return operation.whenComplete(() {
      if (identical(_starting, operation)) _starting = null;
    });
  }

  Future<void> _start() async {
    try {
      await _expressionClassifier.load();
    } catch (exception) {
      // Expression recognition is optional for the practice room. The face
      // detector and speech coaching continue if the bundled model cannot load.
      debugPrint('Could not load the on-device expression model: $exception');
      _events.add('Không tải được model phân tích biểu cảm trên thiết bị.');
    }
    if (_disposed) {
      await _expressionClassifier.dispose();
      return;
    }
    _running = true;
    try {
      await camera.startImageStream(_onCameraImage);
    } catch (_) {
      _running = false;
      rethrow;
    }
  }

  Future<void> _onCameraImage(CameraImage image) async {
    if (!_running || _frameInFlight) return;
    final now = DateTime.now();
    if (now.difference(_lastFrameAt).inMilliseconds < 200) return;
    _lastFrameAt = now;
    _frameInFlight = true;
    try {
      _metrics.recordFrame();
      final face = await _faceAnalyzer.analyze(image);
      if (face == null) {
        _publishExpression(null);
        _maybeFeedback('Hãy đưa khuôn mặt vào giữa khung hình.', now);
        return;
      }
      _metrics.recordFace(face);
      FacialExpressionPrediction prediction;
      try {
        prediction = await _expressionClassifier.classify(
          image,
          face.faceRegion,
        );
      } catch (exception) {
        prediction = FacialExpressionPrediction.uncertain;
        if (!_reportedClassificationError) {
          _reportedClassificationError = true;
          debugPrint('Could not classify the camera face crop: $exception');
          _events.add('Không thể phân tích ảnh khuôn mặt trên thiết bị.');
        }
      }
      _publishExpression(prediction);
      final facing = (1 - (face.yaw.abs() / 45)).clamp(0.0, 1.0) *
          (1 - (face.pitch.abs() / 35)).clamp(0.0, 1.0);
      final poseDelta = _previousYaw == null
          ? 0.0
          : ((_previousYaw! - face.yaw).abs() +
                  (_previousPitch! - face.pitch).abs()) /
              2;
      final stability = (1 - (poseDelta / 20)).clamp(0.0, 1.0);
      _previousYaw = face.yaw;
      _previousPitch = face.pitch;
      if (facing < 0.4) {
        _maybeFeedback('Hãy nhìn vào camera.', now);
      } else if (stability < 0.35) {
        _maybeFeedback('Giữ đầu ổn định hơn khi trình bày.', now);
      }
    } catch (exception) {
      _publishExpression(null);
      if (!_reportedFrameError) {
        _reportedFrameError = true;
        debugPrint('Could not process a coaching camera frame: $exception');
        _events.add('Không đọc được khung hình để phân tích khuôn mặt.');
      }
    } finally {
      _frameInFlight = false;
    }
  }

  void _publishExpression(FacialExpressionPrediction? prediction) {
    final smoothed = _expressionSmoother.add(prediction);
    _metrics.recordFacialExpression(smoothed);
    if (!_expressionEvents.isClosed) _expressionEvents.add(smoothed);
  }

  void _maybeFeedback(String message, DateTime now) {
    if (now.difference(_lastFeedbackAt).inMilliseconds < 1500) return;
    _lastFeedbackAt = now;
    _events.add(message);
  }

  @override
  void recordTranscript(String transcript) {
    _speechAnalyzer.recordTranscript(transcript);
    final speech = _speechAnalyzer.snapshot();
    _metrics.recordSpeech(speech);
    if (speech.words > 0 && speech.startedAt != null) {
      final elapsedMinutes =
          DateTime.now().difference(speech.startedAt!).inMilliseconds / 60000;
      final rate =
          speech.words / (elapsedMinutes < 0.01 ? 0.01 : elapsedMinutes);
      if (rate > 175) _events.add('Bạn đang nói hơi nhanh.');
    }
  }

  @override
  void beginResponse() => _speechAnalyzer.beginResponse();

  @override
  RealtimeCoachingSummary summary({required int durationMs}) =>
      _metrics.summary(durationMs: durationMs);

  @override
  Future<void> stop() async {
    if (!_running) return;
    _running = false;
    await camera.stopImageStream();
  }

  @override
  Future<void> dispose() => _disposing ??= _disposeResources();

  Future<void> _disposeResources() async {
    _disposed = true;
    final starting = _starting;
    if (starting != null) {
      try {
        await starting;
      } catch (_) {}
    }
    try {
      await stop();
    } catch (exception) {
      debugPrint('Could not stop the coaching camera stream: $exception');
    }
    await _expressionClassifier.dispose();
    await _faceAnalyzer.dispose();
    if (!_expressionEvents.isClosed) await _expressionEvents.close();
    await _events.dispose();
  }
}

class _NativeRealtimeFaceAnalyzer implements RealtimeFaceAnalyzer {
  _NativeRealtimeFaceAnalyzer({required this.cameraDescription})
      : _detector = FaceDetector(
          options: FaceDetectorOptions(
            enableClassification: true,
            enableTracking: true,
            performanceMode: FaceDetectorMode.fast,
          ),
        );

  final CameraDescription cameraDescription;
  final FaceDetector _detector;
  static const MethodChannel _visionChannel = MethodChannel(
    'interview.coaching/vision',
  );

  @override
  Future<RealtimeFaceMetrics?> analyze(CameraImage image) async {
    if (Platform.isIOS) {
      final vision = await _visionFaceMetrics(image);
      if (vision != null) return vision;
    }
    final input = _inputImageFromCameraImage(image);
    if (input == null) return null;
    final faces = await _detector.processImage(input);
    if (faces.isEmpty) return null;
    final face = faces.first;
    final rotationDegrees = cameraDescription.sensorOrientation % 360;
    final rotatedWidth = rotationDegrees == 90 || rotationDegrees == 270
        ? image.height
        : image.width;
    final rotatedHeight = rotationDegrees == 90 || rotationDegrees == 270
        ? image.width
        : image.height;
    final bounds = face.boundingBox;
    return RealtimeFaceMetrics(
      yaw: face.headEulerAngleY ?? 0,
      pitch: face.headEulerAngleX ?? 0,
      expression: ((face.smilingProbability ?? 0.5) +
              ((face.leftEyeOpenProbability ?? 0.5) +
                      (face.rightEyeOpenProbability ?? 0.5)) /
                  2) /
          2,
      faceRegion: FaceRegion(
        left: bounds.left / rotatedWidth,
        top: bounds.top / rotatedHeight,
        width: bounds.width / rotatedWidth,
        height: bounds.height / rotatedHeight,
      ),
    );
  }

  Future<RealtimeFaceMetrics?> _visionFaceMetrics(CameraImage image) async {
    if (image.format.group != ImageFormatGroup.bgra8888 ||
        image.planes.length != 1) {
      return null;
    }
    try {
      final result = await _visionChannel
          .invokeMethod<Map<dynamic, dynamic>>('analyzeFace', {
        'width': image.width,
        'height': image.height,
        'bytesPerRow': image.planes.first.bytesPerRow,
        'bytes': image.planes.first.bytes,
      });
      if (result == null) return null;
      return RealtimeFaceMetrics(
        yaw: (result['yaw'] as num?)?.toDouble() ?? 0,
        pitch: (result['pitch'] as num?)?.toDouble() ?? 0,
        expression: (result['expression'] as num?)?.toDouble() ?? 0.5,
        faceRegion: FaceRegion(
          left: (result['faceLeft'] as num?)?.toDouble() ?? 0,
          top: (result['faceTop'] as num?)?.toDouble() ?? 0,
          width: (result['faceWidth'] as num?)?.toDouble() ?? 0,
          height: (result['faceHeight'] as num?)?.toDouble() ?? 0,
        ),
      );
    } on MissingPluginException {
      return null;
    } catch (_) {
      return null;
    }
  }

  InputImage? _inputImageFromCameraImage(CameraImage image) {
    final rotation = InputImageRotationValue.fromRawValue(
      cameraDescription.sensorOrientation,
    );
    if (rotation == null) return null;

    if (Platform.isAndroid) {
      final bytes = _androidNv21Bytes(image);
      if (bytes == null) return null;
      return InputImage.fromBytes(
        bytes: bytes,
        metadata: InputImageMetadata(
          size: Size(image.width.toDouble(), image.height.toDouble()),
          rotation: rotation,
          format: InputImageFormat.nv21,
          bytesPerRow: image.width,
        ),
      );
    }

    final format = InputImageFormatValue.fromRawValue(image.format.raw);
    if (format == null ||
        format != InputImageFormat.bgra8888 ||
        image.planes.length != 1) {
      return null;
    }
    final plane = image.planes.first;
    return InputImage.fromBytes(
      bytes: plane.bytes,
      metadata: InputImageMetadata(
        size: Size(image.width.toDouble(), image.height.toDouble()),
        rotation: rotation,
        format: format,
        bytesPerRow: plane.bytesPerRow,
      ),
    );
  }

  /// ML Kit's byte-array API accepts NV21 on Android, while CameraX delivers
  /// three-stride YUV_420_888 planes. Convert each plane using its row/pixel
  /// stride instead of passing only the Y plane (which silently produced no
  /// face detections on the demo phone).
  Uint8List? _androidNv21Bytes(CameraImage image) {
    final width = image.width;
    final height = image.height;
    if (width <= 0 || height <= 0 || image.planes.isEmpty) return null;

    final ySize = width * height;
    final chromaWidth = (width + 1) ~/ 2;
    final chromaHeight = (height + 1) ~/ 2;
    final output = Uint8List(ySize + 2 * chromaWidth * chromaHeight);

    if (image.planes.length == 1) {
      final bytes = image.planes.first.bytes;
      if (bytes.length < output.length) return null;
      output.setRange(0, output.length, bytes);
      return output;
    }
    if (image.planes.length < 3) return null;

    final yPlane = image.planes[0];
    final uPlane = image.planes[1];
    final vPlane = image.planes[2];
    final yPixelStride = yPlane.bytesPerPixel ?? 1;
    final uPixelStride = uPlane.bytesPerPixel ?? 1;
    final vPixelStride = vPlane.bytesPerPixel ?? 1;

    for (var row = 0; row < height; row++) {
      final sourceRow = row * yPlane.bytesPerRow;
      for (var column = 0; column < width; column++) {
        final sourceIndex = sourceRow + column * yPixelStride;
        if (sourceIndex >= yPlane.bytes.length) return null;
        output[row * width + column] = yPlane.bytes[sourceIndex];
      }
    }

    var targetIndex = ySize;
    for (var row = 0; row < chromaHeight; row++) {
      for (var column = 0; column < chromaWidth; column++) {
        final uIndex = row * uPlane.bytesPerRow + column * uPixelStride;
        final vIndex = row * vPlane.bytesPerRow + column * vPixelStride;
        if (uIndex >= uPlane.bytes.length || vIndex >= vPlane.bytes.length) {
          return null;
        }
        output[targetIndex++] = vPlane.bytes[vIndex];
        output[targetIndex++] = uPlane.bytes[uIndex];
      }
    }
    return output;
  }

  @override
  Future<void> dispose() => _detector.close();
}
