import Flutter
import CoreVideo
import UIKit
import Vision

@main
@objc class AppDelegate: FlutterAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    GeneratedPluginRegistrant.register(with: self)
    if let controller = window?.rootViewController as? FlutterViewController {
      let channel = FlutterMethodChannel(name: "interview.coaching/vision", binaryMessenger: controller.binaryMessenger)
      channel.setMethodCallHandler { [weak self] call, result in
        guard call.method == "analyzeFace" else {
          result(FlutterMethodNotImplemented)
          return
        }
        self?.analyzeFace(call: call, result: result)
      }
    }
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  private func analyzeFace(call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard let arguments = call.arguments as? [String: Any],
          let width = arguments["width"] as? Int,
          let height = arguments["height"] as? Int,
          let bytesPerRow = arguments["bytesPerRow"] as? Int,
          let typedBytes = arguments["bytes"] as? FlutterStandardTypedData else {
      result(nil)
      return
    }

    var pixelBuffer: CVPixelBuffer?
    let status = CVPixelBufferCreate(kCFAllocatorDefault, width, height, kCVPixelFormatType_32BGRA, nil, &pixelBuffer)
    guard status == kCVReturnSuccess, let pixelBuffer else {
      result(nil)
      return
    }

    CVPixelBufferLockBaseAddress(pixelBuffer, [])
    defer { CVPixelBufferUnlockBaseAddress(pixelBuffer, []) }
    guard let destination = CVPixelBufferGetBaseAddress(pixelBuffer) else {
      result(nil)
      return
    }
    let destinationRowBytes = CVPixelBufferGetBytesPerRow(pixelBuffer)
    let source = typedBytes.data
    source.withUnsafeBytes { rawBuffer in
      guard let sourceBase = rawBuffer.baseAddress else { return }
      let rowBytes = min(bytesPerRow, destinationRowBytes)
      for row in 0..<height {
        memcpy(destination.advanced(by: row * destinationRowBytes), sourceBase.advanced(by: row * bytesPerRow), rowBytes)
      }
    }

    let request = VNDetectFaceLandmarksRequest { request, _ in
      guard let face = (request.results as? [VNFaceObservation])?.first else {
        result(nil)
        return
      }
      var expression = 0.5
      if let lips = face.landmarks?.outerLips {
        let points = lips.normalizedPoints
        if let first = points.first, let last = points.last {
          let width = max(abs(last.x - first.x), CGFloat(0.001))
          let minY = points.map(\.y).min() ?? 0
          let maxY = points.map(\.y).max() ?? 0
          expression = Double(min(max(((maxY - minY) / width) * 4, 0), 1))
        }
      }
      let faceBounds = face.boundingBox
      result([
        "yaw": face.yaw?.doubleValue ?? 0,
        "pitch": face.pitch?.doubleValue ?? 0,
        "expression": expression,
        "faceLeft": faceBounds.origin.x,
        "faceTop": 1 - faceBounds.origin.y - faceBounds.height,
        "faceWidth": faceBounds.width,
        "faceHeight": faceBounds.height,
      ])
    }
    let handler = VNImageRequestHandler(cvPixelBuffer: pixelBuffer, orientation: .right, options: [:])
    do {
      try handler.perform([request])
    } catch {
      result(nil)
    }
  }
}
