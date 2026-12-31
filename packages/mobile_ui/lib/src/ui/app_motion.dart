import 'package:flutter/material.dart';

abstract final class AppMotion {
  static Duration duration(BuildContext context, int milliseconds) =>
      MediaQuery.disableAnimationsOf(context) ||
              MediaQuery.accessibleNavigationOf(context)
          ? Duration.zero
          : Duration(milliseconds: milliseconds);
}

/// Fades the selected destination in without recreating any tab's state.
class AppTabStack extends StatefulWidget {
  const AppTabStack({required this.index, required this.children, super.key});

  final int index;
  final List<Widget> children;

  @override
  State<AppTabStack> createState() => _AppTabStackState();
}

class _AppTabStackState extends State<AppTabStack>
    with SingleTickerProviderStateMixin {
  late final _controller = AnimationController(vsync: this, value: 1);
  late final _opacity =
      CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic);
  late final _position = Tween<Offset>(
    begin: const Offset(0, .018),
    end: Offset.zero,
  ).animate(_opacity);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _controller.duration = AppMotion.duration(context, 220);
    if (_controller.duration == Duration.zero) _controller.value = 1;
  }

  @override
  void didUpdateWidget(covariant AppTabStack oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.index != oldWidget.index) {
      FocusManager.instance.primaryFocus?.unfocus();
      if (_controller.duration == Duration.zero) {
        _controller.value = 1;
      } else {
        _controller.forward(from: 0);
      }
    }
  }

  @override
  Widget build(BuildContext context) => IndexedStack(
        index: widget.index,
        children: [
          for (var index = 0; index < widget.children.length; index++)
            TickerMode(
              enabled: index == widget.index,
              child: FadeTransition(
                opacity: _opacity,
                child: SlideTransition(
                  position: _position,
                  child: widget.children[index],
                ),
              ),
            ),
        ],
      );

  @override
  void dispose() {
    _opacity.dispose();
    _controller.dispose();
    super.dispose();
  }
}

/// Plays once on insertion; data refreshes keep the current presentation.
class AppReveal extends StatelessWidget {
  const AppReveal({required this.child, this.delayMilliseconds = 0, super.key});

  final Widget child;
  final int delayMilliseconds;

  @override
  Widget build(BuildContext context) {
    final delay = delayMilliseconds.clamp(0, 140);
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: AppMotion.duration(context, 260 + delay),
      curve: Interval(delay / (260 + delay), 1, curve: Curves.easeOutCubic),
      child: child,
      builder: (context, value, child) => Opacity(
        opacity: value,
        child: Transform.translate(
          offset: Offset(0, 8 * (1 - value)),
          child: child,
        ),
      ),
    );
  }
}

/// A short crossfade highlights actual data changes without inventing values.
class AppAnimatedValue extends StatelessWidget {
  const AppAnimatedValue({required this.value, required this.child, super.key});

  final Object value;
  final Widget child;

  @override
  Widget build(BuildContext context) => AnimatedSwitcher(
        duration: AppMotion.duration(context, 220),
        switchInCurve: Curves.easeOutCubic,
        switchOutCurve: Curves.easeInCubic,
        transitionBuilder: (child, animation) => FadeTransition(
          opacity: animation,
          child: ScaleTransition(
            scale: Tween(begin: .96, end: 1.0).animate(animation),
            child: child,
          ),
        ),
        child: KeyedSubtree(key: ValueKey(value), child: child),
      );
}

class AppScoreRing extends StatelessWidget {
  const AppScoreRing(
      {required this.score,
      this.color = Colors.white,
      this.trackColor,
      this.labelColor = Colors.white70,
      super.key});

  final int? score;
  final Color color;
  final Color? trackColor;
  final Color labelColor;

  @override
  Widget build(BuildContext context) {
    final target = score?.clamp(0, 100);
    final size =
        88 * (MediaQuery.textScalerOf(context).scale(14) / 14).clamp(1.0, 1.5);
    return Semantics(
      label: target == null ? null : '$target / 100',
      excludeSemantics: target != null,
      child: SizedBox.square(
        dimension: size,
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: target?.toDouble() ?? 0),
          duration: AppMotion.duration(context, 480),
          curve: Curves.easeOutCubic,
          builder: (context, value, _) => Stack(
            fit: StackFit.expand,
            alignment: Alignment.center,
            children: [
              CircularProgressIndicator(
                value: target == null ? null : value / 100,
                strokeWidth: 7,
                backgroundColor: trackColor ?? color.withValues(alpha: .24),
                color: color,
                strokeCap: StrokeCap.round,
              ),
              if (target != null)
                Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '${value.round()}',
                        style: Theme.of(context)
                            .textTheme
                            .headlineMedium
                            ?.copyWith(
                                color: color, fontWeight: FontWeight.w800),
                      ),
                      Text('/100',
                          style: Theme.of(context)
                              .textTheme
                              .labelSmall
                              ?.copyWith(color: labelColor)),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One lightweight pulse for the whole list, paused for reduced motion/offstage.
class AppLoadingList extends StatefulWidget {
  const AppLoadingList({required this.label, this.count = 3, super.key});

  final String label;
  final int count;

  @override
  State<AppLoadingList> createState() => _AppLoadingListState();
}

class _AppLoadingListState extends State<AppLoadingList>
    with SingleTickerProviderStateMixin {
  late final _controller = AnimationController(
      vsync: this, duration: const Duration(milliseconds: 900), value: 1);
  late final _opacity = Tween(begin: .5, end: 1.0).animate(_controller);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (AppMotion.duration(context, 900) == Duration.zero) {
      _controller.stop();
      _controller.value = 1;
    } else if (!_controller.isAnimating) {
      _controller.repeat(reverse: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    Widget bar(double width) => FractionallySizedBox(
          widthFactor: width,
          alignment: Alignment.centerLeft,
          child: Container(
              height: 10,
              decoration: BoxDecoration(
                  color: scheme.onSurface.withValues(alpha: .12),
                  borderRadius: BorderRadius.circular(6))),
        );
    return Semantics(
      label: widget.label,
      container: true,
      child: ExcludeSemantics(
          child: FadeTransition(
              opacity: _opacity,
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                for (var index = 0; index < widget.count.clamp(1, 6); index++)
                  Container(
                      margin: const EdgeInsets.symmetric(vertical: 5),
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                          color: scheme.surface,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: scheme.outlineVariant)),
                      child: Row(children: [
                        Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                                color: scheme.primaryContainer,
                                borderRadius: BorderRadius.circular(13))),
                        const SizedBox(width: 14),
                        Expanded(
                            child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                              bar(.7),
                              const SizedBox(height: 10),
                              bar(.95),
                              const SizedBox(height: 8),
                              bar(.45)
                            ])),
                      ])),
              ]))),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }
}
