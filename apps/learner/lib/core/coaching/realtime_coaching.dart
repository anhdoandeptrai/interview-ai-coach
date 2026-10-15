export 'realtime_coaching_types.dart';
export 'facial_expression.dart';

import 'realtime_coaching_types.dart';
import 'realtime_coaching_stub.dart'
    if (dart.library.io) 'realtime_coaching_native.dart' as platform;

RealtimeCoachingEngine createRealtimeCoachingEngine({
  required dynamic camera,
  required dynamic cameraDescription,
}) =>
    platform.createRealtimeCoachingEngine(
      camera: camera,
      cameraDescription: cameraDescription,
    );
