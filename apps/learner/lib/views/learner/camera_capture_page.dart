import 'package:camera/camera.dart';
import '../../core/i18n/app_localizations.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

class CapturedVideo {
  const CapturedVideo({required this.bytes, required this.mime});
  final Uint8List bytes;
  final String mime;
}

class CameraCapturePage extends StatefulWidget {
  const CameraCapturePage({
    this.title = 'Practice with camera',
    this.modeLabel = 'Camera practice',
    this.prompt,
    super.key,
  });

  final String title;
  final String modeLabel;
  final String? prompt;

  @override
  State<CameraCapturePage> createState() => _CameraCapturePageState();
}

class _CameraCapturePageState extends State<CameraCapturePage> {
  CameraController? _controller;
  Object? _error;
  bool _loading = true;
  bool _recording = false;

  @override
  void initState() {
    super.initState();
    _initialize();
  }

  Future<void> _initialize() async {
    try {
      final cameras = await availableCameras();
      if (cameras.isEmpty) {
        throw StateError('No camera is available on this device.');
      }
      final camera = cameras.firstWhere(
        (item) => item.lensDirection == CameraLensDirection.front,
        orElse: () => cameras.first,
      );
      final controller =
          CameraController(camera, ResolutionPreset.medium, enableAudio: true);
      await controller.initialize();
      if (!mounted) {
        await controller.dispose();
        return;
      }
      setState(() {
        _controller = controller;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error;
        _loading = false;
      });
    }
  }

  Future<void> _toggleRecording() async {
    final controller = _controller;
    if (controller == null || !controller.value.isInitialized) return;
    try {
      if (!_recording) {
        await controller.startVideoRecording();
        if (mounted) setState(() => _recording = true);
        return;
      }
      final file = await controller.stopVideoRecording();
      final bytes = await file.readAsBytes();
      if (!mounted) return;
      Navigator.of(context).pop(CapturedVideo(
          bytes: bytes, mime: kIsWeb ? 'video/webm' : 'video/mp4'));
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = error);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(widget.title)),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null
                ? _ErrorState(error: _error!, onRetry: _initialize)
                : _controller == null
                    ? Center(child: Text(context.tr('camera-unavailable')))
                    : SafeArea(
                        child: Column(
                          children: [
                            Expanded(
                              child: Center(
                                child: AspectRatio(
                                  aspectRatio: _controller!.value.aspectRatio,
                                  child: CameraPreview(_controller!),
                                ),
                              ),
                            ),
                            Padding(
                              padding:
                                  const EdgeInsets.fromLTRB(20, 16, 20, 24),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  if (widget.prompt != null)
                                    Card.filled(
                                      color: Theme.of(context).colorScheme.primaryContainer,
                                      child: Padding(
                                        padding: const EdgeInsets.all(16),
                                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                          Text(widget.modeLabel.toUpperCase(), style: Theme.of(context).textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w800, color: Theme.of(context).colorScheme.primary)),
                                          const SizedBox(height: 6),
                                          Text(widget.prompt!, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                                        ]),
                                      ),
                                    ),
                                  if (widget.prompt != null) const SizedBox(height: 12),
                                  Card.filled(
                                    color: Theme.of(context)
                                        .colorScheme
                                        .primaryContainer,
                                    child: Padding(
                                      padding: EdgeInsets.all(16),
                                      child: Text(context.tr('camera-upload-consent-hint')),
                                    ),
                                  ),
                                  const SizedBox(height: 12),
                                  FilledButton.icon(
                                    onPressed: _toggleRecording,
                                    icon: Icon(_recording
                                        ? Icons.stop_circle_outlined
                                        : Icons.videocam_outlined),
                                    label: Text(_recording
                                        ? context.tr('camera-stop-upload')
                                        : context.tr('camera-start-recording')),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
      );

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.videocam_off_outlined,
                  size: 48, color: Theme.of(context).colorScheme.error),
              const SizedBox(height: 12),
              Text(context.tr('camera-permission-hint'),
                  textAlign: TextAlign.center),
              const SizedBox(height: 12),
              OutlinedButton(
                  onPressed: onRetry, child: Text(context.tr('common-try-again'))),
              const SizedBox(height: 8),
              Text('$error',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      );
}
