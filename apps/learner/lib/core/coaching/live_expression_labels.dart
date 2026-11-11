import 'facial_expression.dart';

/// Translation keys used for the live interview expression cue.
///
/// Labels are phrased as coaching observations for an interview setting,
/// rather than literal classifier class names.
String liveExpressionLabelKey(FacialExpression? expression) =>
    switch (expression) {
      FacialExpression.angry => 'live-camera-expression-angry',
      FacialExpression.disgust => 'live-camera-expression-disgust',
      FacialExpression.fear => 'live-camera-expression-fear',
      FacialExpression.happy => 'live-camera-expression-happy',
      FacialExpression.sad => 'live-camera-expression-sad',
      FacialExpression.surprise => 'live-camera-expression-surprise',
      FacialExpression.neutral => 'live-camera-expression-neutral',
      null => 'live-camera-expression-uncertain',
    };
