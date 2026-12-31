import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';

import 'app_motion.dart';

abstract final class AppUi {
  static double bottomContentPadding(BuildContext context) =>
      100 +
      ((MediaQuery.textScalerOf(context).scale(14) / 14 - 1).clamp(0.0, 1.0) *
          32) +
      MediaQuery.viewPaddingOf(context).bottom;

  static const pagePadding = EdgeInsets.fromLTRB(16, 16, 16, 24);
  static const cardRadius = 20.0;
  static const controlRadius = 12.0;
  static const sectionGap = SizedBox(height: 14);
  static const dataFontFamily = 'packages/interview_mobile_ui/JetBrainsMono';
  static const brandRed = Color(0xFFC4161C);

  static const heroGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFF1E3A8A), Color(0xFF2563EB)],
  );
}

abstract final class AppShadows {
  static List<BoxShadow> softCard(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return dark
        ? const [
            BoxShadow(
              color: Color(0x26000000),
              blurRadius: 12,
              offset: Offset(0, 4),
            ),
          ]
        : const [
            BoxShadow(
              color: Color(0x060F172A),
              blurRadius: 10,
              offset: Offset(0, 2),
            ),
          ];
  }

  static List<BoxShadow> primaryGlow(Color color) => [
        BoxShadow(
          color: color.withValues(alpha: .26),
          blurRadius: 16,
          offset: const Offset(0, 6),
        ),
      ];

  static List<BoxShadow> floatingBar(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return dark
        ? const [
            BoxShadow(
              color: Color(0x33000000),
              blurRadius: 20,
              offset: Offset(0, 8),
            ),
          ]
        : const [
            BoxShadow(
              color: Color(0x0F0F172A),
              blurRadius: 20,
              offset: Offset(0, 8),
            ),
          ];
  }
}

class AppSurfaceCard extends StatelessWidget {
  const AppSurfaceCard({
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.radius = 16.0,
    this.color,
    this.borderColor,
    this.onTap,
    super.key,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;
  final Color? color;
  final Color? borderColor;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final effectiveColor = color ?? scheme.surface;
    final effectiveBorder = borderColor ??
        (dark
            ? scheme.outlineVariant.withValues(alpha: .36)
            : const Color(0xFFE8EDF3));
    return DecoratedBox(
      decoration: BoxDecoration(
        color: effectiveColor,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: effectiveBorder),
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(radius),
        clipBehavior: Clip.antiAlias,
        child: onTap == null
            ? Padding(padding: padding, child: child)
            : InkWell(
                borderRadius: BorderRadius.circular(radius),
                onTap: onTap,
                child: Padding(padding: padding, child: child),
              ),
      ),
    );
  }
}

/// A quiet category icon; status indicators keep their own semantic colors.
class AppCategoryIcon extends StatelessWidget {
  const AppCategoryIcon({required this.icon, super.key});
  final IconData icon;

  @override
  Widget build(BuildContext context) => Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(
          color: const Color(0xFFF3F5F9),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Icon(icon, size: 19, color: const Color(0xFF1E293B)),
      );
}

/// Full-width sheet used above mineral-canvas page content.
class AppHeaderSheet extends StatelessWidget {
  const AppHeaderSheet(
      {required this.child, this.includeTopInset = false, super.key});
  final Widget child;
  final bool includeTopInset;

  @override
  Widget build(BuildContext context) => Container(
        padding: EdgeInsets.fromLTRB(
            20,
            16 + (includeTopInset ? MediaQuery.paddingOf(context).top : 0),
            20,
            20),
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surface,
          border: const Border(bottom: BorderSide(color: Color(0xFFE6ECF2))),
        ),
        child: child,
      );
}

enum UefNoticeTone { info, success, warning, error }

Future<void> showUefNoticeDialog(
  BuildContext context, {
  required String title,
  required String message,
  required String actionLabel,
  UefNoticeTone tone = UefNoticeTone.info,
}) =>
    showDialog<void>(
      context: context,
      barrierColor: const Color(0x990B1220),
      builder: (_) => UefNoticeDialog(
        title: title,
        message: message,
        actionLabel: actionLabel,
        tone: tone,
      ),
    );

class UefNoticeDialog extends StatelessWidget {
  const UefNoticeDialog({
    required this.title,
    required this.message,
    required this.actionLabel,
    this.tone = UefNoticeTone.info,
    super.key,
  });

  final String title;
  final String message;
  final String actionLabel;
  final UefNoticeTone tone;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final (icon, accent, tint) = switch (tone) {
      UefNoticeTone.info => (
          Icons.info_outline_rounded,
          scheme.primary,
          scheme.primaryContainer,
        ),
      UefNoticeTone.success => (
          Icons.check_circle_outline_rounded,
          const Color(0xFF13795B),
          const Color(0xFFE3F5EE),
        ),
      UefNoticeTone.warning => (
          Icons.warning_amber_rounded,
          const Color(0xFF9A6700),
          const Color(0xFFFFF3D2),
        ),
      UefNoticeTone.error => (
          Icons.error_outline_rounded,
          const Color(0xFFC4161C),
          const Color(0xFFFCE8E8),
        ),
    };

    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
      backgroundColor: Colors.transparent,
      elevation: 0,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 400),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(22),
          child: Material(
            color: scheme.surface,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: SingleChildScrollView(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(24, 24, 24, 20),
                      child: Column(
                        children: [
                          Container(
                            width: 48,
                            height: 48,
                            decoration: BoxDecoration(
                              color: tint,
                              shape: BoxShape.circle,
                            ),
                            child: Icon(icon, color: accent, size: 25),
                          ),
                          const SizedBox(height: 14),
                          Text(
                            title,
                            textAlign: TextAlign.center,
                            style: Theme.of(context)
                                .textTheme
                                .titleMedium
                                ?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            message,
                            textAlign: TextAlign.center,
                            style: Theme.of(context)
                                .textTheme
                                .bodyMedium
                                ?.copyWith(
                                  color: scheme.onSurfaceVariant,
                                  height: 1.4,
                                ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                Divider(height: 1, color: scheme.outlineVariant),
                Semantics(
                  button: true,
                  child: SizedBox(
                    width: double.infinity,
                    // Allow translated labels and system text scaling to wrap.
                    child: TextButton(
                      style: TextButton.styleFrom(
                        minimumSize: const Size.fromHeight(52),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 20,
                          vertical: 16,
                        ),
                        foregroundColor: accent,
                        shape: const RoundedRectangleBorder(),
                      ),
                      onPressed: () => Navigator.of(context).pop(),
                      child: Text(
                        actionLabel,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class AppTopBar extends StatelessWidget {
  const AppTopBar({required this.title, this.subtitle, this.action, super.key});

  final String title;
  final String? subtitle;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        fontWeight: FontWeight.w900,
                        letterSpacing: -.4,
                      ),
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    subtitle!,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                  ),
                ],
              ],
            ),
          ),
          if (action != null) action!,
        ],
      );
}

class AppModeCard extends StatelessWidget {
  const AppModeCard({
    required this.title,
    required this.description,
    required this.icon,
    required this.color,
    required this.onTap,
    this.foreground,
    super.key,
  });

  final String title;
  final String description;
  final IconData icon;
  final Color color;
  final Color? foreground;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final ink = foreground ?? Theme.of(context).colorScheme.onSurface;
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: color,
      borderRadius: BorderRadius.circular(AppUi.cardRadius),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppUi.cardRadius),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, size: 28, color: ink),
              const Spacer(),
              Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.titleSmall?.copyWith(
                      color: ink,
                      fontWeight: FontWeight.w900,
                    ),
              ),
              const SizedBox(height: 4),
              Text(
                description,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: ink.withValues(alpha: .76),
                      height: 1.25,
                    ),
              ),
              const SizedBox(height: 10),
              Align(
                alignment: Alignment.centerRight,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: scheme.surface.withValues(alpha: .86),
                    shape: BoxShape.circle,
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(7),
                    child: Icon(
                      Icons.arrow_forward_rounded,
                      size: 17,
                      color: ink,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class AppLiveSignalPill extends StatelessWidget {
  const AppLiveSignalPill({
    required this.icon,
    required this.label,
    required this.value,
    this.active = false,
    super.key,
  });

  final IconData icon;
  final String label;
  final String value;
  final bool active;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: scheme.surface.withValues(alpha: .92),
        borderRadius: BorderRadius.circular(AppUi.controlRadius),
        border: Border.all(color: scheme.outlineVariant),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: scheme.primary),
          const SizedBox(width: 6),
          Text(
            label,
            style: Theme.of(
              context,
            ).textTheme.labelSmall?.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(width: 6),
          Text(
            value,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: scheme.onSurfaceVariant,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(width: 5),
          Container(
            width: 7,
            height: 7,
            decoration: BoxDecoration(
              color: active ? scheme.secondary : scheme.outline,
              shape: BoxShape.circle,
            ),
          ),
        ],
      ),
    );
  }
}

class AppChoicePill extends StatelessWidget {
  const AppChoicePill({
    required this.label,
    required this.selected,
    required this.onTap,
    super.key,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Expanded(
      child: InkWell(
        borderRadius: BorderRadius.circular(AppUi.controlRadius),
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(vertical: 13),
          decoration: BoxDecoration(
            color: selected
                ? scheme.primaryContainer
                : scheme.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: selected ? scheme.primary : scheme.outlineVariant,
              width: selected ? 1.5 : 1,
            ),
          ),
          child: Text(
            label,
            style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  color:
                      selected ? scheme.onPrimaryContainer : scheme.onSurface,
                  fontWeight: FontWeight.w800,
                ),
          ),
        ),
      ),
    );
  }
}

/// Shared brand lockup used by auth, splash and profile entry points.
class AppBrand extends StatelessWidget {
  const AppBrand({this.width = 230, this.height = 100, super.key});

  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    final compact = height < 88;
    final compactLogoWidth = (width - 100).clamp(64.0, 88.0).toDouble();
    final compactLogoHeight = compactLogoWidth * (899 / 1280);
    return SizedBox(
      width: width,
      height: height,
      child: Align(
        alignment: compact ? Alignment.centerLeft : Alignment.center,
        child: Semantics(
          label:
              'Logo Trường Đại học Kinh tế - Tài chính Thành phố Hồ Chí Minh',
          child: Image.asset(
            'assets/brand/logo-horizontal.png',
            width: compact ? compactLogoWidth : width,
            height: compact ? compactLogoHeight : height,
            fit: BoxFit.contain,
            semanticLabel: 'Logo đầy đủ Trường Đại học UEF',
          ),
        ),
      ),
    );
  }
}

class AppHeader extends StatelessWidget {
  const AppHeader({
    required this.initials,
    required this.onOpenNotifications,
    required this.unreadNotificationCount,
    required this.onOpenProfile,
    super.key,
  });

  final String initials;
  final VoidCallback onOpenNotifications;
  final int unreadNotificationCount;
  final VoidCallback onOpenProfile;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return SizedBox(
      height: 66,
      child: Row(
        children: [
          Image.asset(
            'assets/brand/logo-horizontal.png',
            width: 74,
            height: 54,
            fit: BoxFit.contain,
            semanticLabel: 'Logo UEF',
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        'UEF Coach',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              fontFamily:
                                  'packages/interview_mobile_ui/SpaceGrotesk',
                              fontWeight: FontWeight.w700,
                              color: scheme.onSurface,
                            ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    Text(
                      'AI',
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: AppUi.brandRed,
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                  ],
                ),
                Text(
                  'Cổng phát triển sự nghiệp',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: scheme.onSurfaceVariant,
                        fontSize: 11,
                        height: 1.2,
                      ),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Thông báo',
            onPressed: onOpenNotifications,
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            icon: Badge(
              backgroundColor: AppUi.brandRed,
              isLabelVisible: unreadNotificationCount > 0,
              label: unreadNotificationCount > 9
                  ? const Text('9+')
                  : Text('$unreadNotificationCount'),
              child: Icon(
                Icons.notifications_none_rounded,
                size: 21,
                color: scheme.onSurface,
              ),
            ),
          ),
          const SizedBox(width: 3),
          Semantics(
            button: true,
            label: 'Mở hồ sơ',
            child: InkWell(
              borderRadius: BorderRadius.circular(24),
              onTap: onOpenProfile,
              child: Padding(
                padding: const EdgeInsets.all(8),
                child: CircleAvatar(
                  radius: 16,
                  backgroundColor: const Color(0xFFE9EEF8),
                  child: Text(
                    initials,
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: scheme.primary,
                          fontWeight: FontWeight.w800,
                        ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class AppNavigationDestination {
  const AppNavigationDestination({
    required this.label,
    required this.icon,
    required this.selectedIcon,
  });

  final String label;
  final Widget icon;
  final Widget selectedIcon;
}

class AppNavigationBar extends StatelessWidget {
  const AppNavigationBar({
    required this.selectedIndex,
    required this.onDestinationSelected,
    required this.destinations,
    this.centerIndex,
    super.key,
  });

  final int selectedIndex;
  final ValueChanged<int> onDestinationSelected;
  final List<AppNavigationDestination> destinations;
  final int? centerIndex;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final textScale =
        (MediaQuery.textScalerOf(context).scale(11) / 11).clamp(1.0, 2.0);
    final barHeight = 70.0 + (textScale - 1) * 32;
    final center = centerIndex;
    return SafeArea(
      top: false,
      minimum: const EdgeInsets.fromLTRB(12, 6, 12, 10),
      child: SizedBox(
        height: barHeight + (center == null ? 0 : 20),
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Positioned.fill(
              top: center == null ? 0 : 20,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(32),
                  boxShadow: AppShadows.floatingBar(context),
                ),
                child: ClipPath(
                  clipper: _NavigationGlassClipper(notched: center != null),
                  child: BackdropFilter(
                    filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color:
                            scheme.surface.withValues(alpha: dark ? .28 : .32),
                        borderRadius: BorderRadius.circular(32),
                        border: Border.all(
                          color: dark
                              ? scheme.outlineVariant.withValues(alpha: .35)
                              : Colors.white.withValues(alpha: .68),
                          width: 1.1,
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(5),
                        child: Material(
                          color: Colors.transparent,
                          child: Row(children: [
                            for (var index = 0;
                                index < destinations.length;
                                index++)
                              Expanded(
                                child: index == center
                                    ? const SizedBox.expand()
                                    : _NavigationItem(
                                        destination: destinations[index],
                                        selected: selectedIndex == index,
                                        onTap: () =>
                                            onDestinationSelected(index),
                                        color: scheme.primary,
                                        inactiveColor: scheme.onSurfaceVariant,
                                        selectedBackground:
                                            scheme.primaryContainer,
                                      ),
                              ),
                          ]),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            if (center != null)
              Align(
                alignment: Alignment.topCenter,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => onDestinationSelected(center),
                  child: SizedBox(
                    width: 76,
                    child: Column(children: [
                      Semantics(
                        selected: selectedIndex == center,
                        button: true,
                        label: destinations[center].label,
                        child: SizedBox.square(
                          dimension: 56,
                          child: ClipOval(
                            child: BackdropFilter(
                              filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
                              child: DecoratedBox(
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: selectedIndex == center
                                        ? scheme.surface
                                        : (dark
                                            ? scheme.outlineVariant
                                                .withValues(alpha: .38)
                                            : Colors.white
                                                .withValues(alpha: .72)),
                                    width: 1.6,
                                  ),
                                  boxShadow: selectedIndex == center
                                      ? AppShadows.primaryGlow(scheme.primary)
                                      : [
                                          BoxShadow(
                                            color: const Color(0xFF0F172A)
                                                .withValues(
                                                    alpha: dark ? .24 : .08),
                                            blurRadius: 12,
                                            offset: const Offset(0, 4),
                                          ),
                                        ],
                                ),
                                child: Material(
                                  color: selectedIndex == center
                                      ? scheme.primary
                                      : scheme.surface
                                          .withValues(alpha: dark ? .36 : .40),
                                  shape: const CircleBorder(),
                                  child: InkWell(
                                    customBorder: const CircleBorder(),
                                    onTap: () => onDestinationSelected(center),
                                    child: IconTheme(
                                      data: IconThemeData(
                                        size: 25,
                                        color: selectedIndex == center
                                            ? scheme.onPrimary
                                            : scheme.onSurfaceVariant,
                                      ),
                                      child: selectedIndex == center
                                          ? destinations[center].selectedIcon
                                          : destinations[center].icon,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 4),
                      ExcludeSemantics(
                        child: Text(
                          destinations[center].label,
                          textAlign: TextAlign.center,
                          maxLines: 2,
                          style:
                              Theme.of(context).textTheme.labelSmall?.copyWith(
                                    fontSize: 10.5,
                                    height: 1.1,
                                    color: selectedIndex == center
                                        ? scheme.primary
                                        : scheme.onSurfaceVariant,
                                    fontWeight: selectedIndex == center
                                        ? FontWeight.w800
                                        : FontWeight.w500,
                                  ),
                        ),
                      ),
                    ]),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _NavigationGlassClipper extends CustomClipper<Path> {
  const _NavigationGlassClipper({required this.notched});
  final bool notched;

  @override
  Path getClip(Size size) {
    final pill = Path()
      ..addRRect(RRect.fromRectAndRadius(
          Offset.zero & size, const Radius.circular(32)));
    if (!notched) return pill;
    final notch = Path()
      ..addOval(Rect.fromCircle(center: Offset(size.width / 2, 8), radius: 31));
    return Path.combine(PathOperation.difference, pill, notch);
  }

  @override
  bool shouldReclip(_NavigationGlassClipper oldClipper) =>
      notched != oldClipper.notched;
}

class _NavigationItem extends StatelessWidget {
  const _NavigationItem({
    required this.destination,
    required this.selected,
    required this.onTap,
    required this.color,
    required this.inactiveColor,
    required this.selectedBackground,
  });

  final AppNavigationDestination destination;
  final bool selected;
  final VoidCallback onTap;
  final Color color;
  final Color inactiveColor;
  final Color selectedBackground;

  @override
  Widget build(BuildContext context) {
    final itemColor = selected ? color : inactiveColor;
    return Semantics(
      button: true,
      selected: selected,
      label: destination.label,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(24),
        child: AnimatedContainer(
          duration: AppMotion.duration(context, 180),
          curve: Curves.easeOut,
          decoration: BoxDecoration(
            color: selected
                ? selectedBackground.withValues(alpha: .65)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(24),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 5),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              IconTheme(
                data: IconThemeData(color: itemColor, size: 21),
                child: selected ? destination.selectedIcon : destination.icon,
              ),
              const SizedBox(height: 2),
              AnimatedDefaultTextStyle(
                duration: AppMotion.duration(context, 160),
                style: Theme.of(context).textTheme.labelSmall!.copyWith(
                      color: itemColor,
                      fontSize: 10.5,
                      height: 1.1,
                      fontWeight: selected ? FontWeight.w800 : FontWeight.w500,
                    ),
                child: Text(
                  destination.label,
                  maxLines: 2,
                  textAlign: TextAlign.center,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class AppSectionHeader extends StatelessWidget {
  const AppSectionHeader({
    required this.title,
    this.subtitle,
    this.actionLabel,
    this.onAction,
    super.key,
  });

  final String title;
  final String? subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: Theme.of(
                    context,
                  ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    subtitle!,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                  ),
                ],
              ],
            ),
          ),
          if (actionLabel != null && onAction != null)
            TextButton(onPressed: onAction, child: Text(actionLabel!)),
        ],
      );
}

class AppFlowSteps extends StatelessWidget {
  const AppFlowSteps({
    required this.labels,
    required this.currentStep,
    super.key,
  });

  final List<String> labels;
  final int currentStep;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final activeStep = currentStep.clamp(0, labels.length - 1);
    const stepIcons = [
      Icons.description_outlined,
      Icons.tune_rounded,
      Icons.videocam_outlined,
    ];
    return Semantics(
      label:
          'Step ${activeStep + 1} of ${labels.length}: ${labels[activeStep]}',
      child: Row(
        children: [
          for (var index = 0; index < labels.length; index++) ...[
            Container(
              width: 22,
              height: 22,
              decoration: BoxDecoration(
                color: index <= activeStep
                    ? scheme.primary
                    : scheme.surfaceContainerHighest,
                shape: BoxShape.circle,
              ),
              child: Center(
                child: index < activeStep
                    ? Icon(
                        Icons.check_rounded,
                        size: 14,
                        color: scheme.onPrimary,
                      )
                    : Icon(
                        index < stepIcons.length
                            ? stepIcons[index]
                            : Icons.circle_outlined,
                        size: 13,
                        color: index == activeStep
                            ? scheme.onPrimary
                            : scheme.onSurfaceVariant,
                      ),
              ),
            ),
            if (index < labels.length - 1)
              Expanded(
                child: Container(
                  height: 2,
                  margin: const EdgeInsets.symmetric(horizontal: 6),
                  color: index < activeStep
                      ? scheme.primary
                      : scheme.outlineVariant,
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class AppStatusChip extends StatelessWidget {
  const AppStatusChip({required this.label, this.icon, this.color, super.key});

  final String label;
  final IconData? icon;
  final Color? color;

  @override
  Widget build(BuildContext context) => Chip(
        avatar: icon == null ? null : Icon(icon, size: 16, color: color),
        label: Text(label),
        side: BorderSide.none,
        backgroundColor: color?.withValues(alpha: 0.12) ??
            Theme.of(context).colorScheme.surfaceContainerHighest,
        labelStyle: TextStyle(
          color: color ?? Theme.of(context).colorScheme.onSurfaceVariant,
          fontWeight: FontWeight.w700,
        ),
      );
}

class AppSignalTile extends StatelessWidget {
  const AppSignalTile({
    required this.icon,
    required this.label,
    required this.value,
    super.key,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
      decoration: BoxDecoration(
        color: scheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: scheme.primary),
          const SizedBox(height: 6),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(
              context,
            ).textTheme.labelSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(
              context,
            ).textTheme.labelSmall?.copyWith(color: scheme.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}

class AppMetricCard extends StatelessWidget {
  const AppMetricCard({
    required this.label,
    required this.value,
    this.caption,
    this.icon,
    super.key,
  });

  final String label;
  final String value;
  final String? caption;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => Card.outlined(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              if (icon != null) ...[
                Icon(icon, color: Theme.of(context).colorScheme.primary),
                const SizedBox(width: 12),
              ],
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color:
                                Theme.of(context).colorScheme.onSurfaceVariant,
                          ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      value,
                      style:
                          Theme.of(context).textTheme.headlineSmall?.copyWith(
                                fontWeight: FontWeight.w900,
                              ),
                    ),
                    if (caption != null)
                      Text(caption!,
                          style: Theme.of(context).textTheme.bodySmall),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
}

class AppEmptyState extends StatelessWidget {
  const AppEmptyState({
    required this.icon,
    required this.title,
    required this.message,
    this.actionLabel,
    this.onAction,
    super.key,
  });

  final IconData icon;
  final String title;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            AppCategoryIcon(icon: icon),
            const SizedBox(height: 16),
            Text(
              title,
              textAlign: TextAlign.center,
              style: Theme.of(
                context,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 6),
            Text(
              message,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
            ),
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: 12),
              FilledButton(onPressed: onAction, child: Text(actionLabel!)),
            ],
          ],
        ),
      ),
    );
  }
}

class AppErrorState extends StatelessWidget {
  const AppErrorState({
    required this.title,
    required this.message,
    this.retryLabel,
    this.onRetry,
    super.key,
  });

  final String title;
  final String message;
  final String? retryLabel;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) => Card.outlined(
        child: ListTile(
          leading: Icon(
            Icons.error_outline,
            color: Theme.of(context).colorScheme.error,
          ),
          title: Text(title),
          subtitle: Text(message),
          trailing: onRetry == null
              ? null
              : IconButton(
                  onPressed: onRetry,
                  tooltip: retryLabel,
                  icon: const Icon(Icons.refresh),
                ),
        ),
      );
}

class AppScoreBadge extends StatelessWidget {
  const AppScoreBadge({required this.score, this.label = 'Score', super.key});

  final double? score;
  final String label;

  @override
  Widget build(BuildContext context) => AppStatusChip(
        label: score == null ? '$label —' : '$label ${score!.round()}',
        icon: Icons.insights_outlined,
        color: Theme.of(context).colorScheme.primary,
      );
}

class AppProgressCard extends StatelessWidget {
  const AppProgressCard({
    required this.title,
    required this.value,
    required this.progress,
    this.subtitle,
    super.key,
  });

  final String title;
  final String value;
  final double progress;
  final String? subtitle;

  @override
  Widget build(BuildContext context) => Card.filled(
        color: Theme.of(context).colorScheme.primaryContainer,
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      title,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                  ),
                  Text(
                    value,
                    style: Theme.of(
                      context,
                    )
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.w900),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: LinearProgressIndicator(
                  value: progress.clamp(0, 1),
                  minHeight: 8,
                  backgroundColor: Theme.of(
                    context,
                  ).colorScheme.surface.withValues(alpha: 0.55),
                ),
              ),
              if (subtitle != null) ...[
                const SizedBox(height: 8),
                Text(
                  subtitle!,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: Theme.of(context).colorScheme.onPrimaryContainer,
                      ),
                ),
              ],
            ],
          ),
        ),
      );
}
