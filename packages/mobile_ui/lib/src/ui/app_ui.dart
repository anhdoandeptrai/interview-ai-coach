import 'package:flutter/material.dart';

abstract final class AppUi {
  static const pagePadding = EdgeInsets.fromLTRB(16, 16, 16, 32);
  static const cardRadius = 16.0;
  static const controlRadius = 12.0;
  static const sectionGap = SizedBox(height: 16);
  static const dataFontFamily = 'JetBrainsMono';
  static const brandRed = Color(0xFFB91C1C);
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
                Text(title,
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        fontWeight: FontWeight.w900, letterSpacing: -.4)),
                if (subtitle != null) ...[
                  const SizedBox(height: 4),
                  Text(subtitle!,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color:
                              Theme.of(context).colorScheme.onSurfaceVariant)),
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
              Text(title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context)
                      .textTheme
                      .titleSmall
                      ?.copyWith(color: ink, fontWeight: FontWeight.w900)),
              const SizedBox(height: 4),
              Text(description,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: ink.withValues(alpha: .76), height: 1.25)),
              const SizedBox(height: 10),
              Align(
                alignment: Alignment.centerRight,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                      color: scheme.surface.withValues(alpha: .86),
                      shape: BoxShape.circle),
                  child: Padding(
                    padding: const EdgeInsets.all(7),
                    child:
                        Icon(Icons.arrow_forward_rounded, size: 17, color: ink),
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
          Text(label,
              style: Theme.of(context)
                  .textTheme
                  .labelSmall
                  ?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(width: 6),
          Text(value,
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: scheme.onSurfaceVariant, fontWeight: FontWeight.w600)),
          const SizedBox(width: 5),
          Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(
                  color: active ? scheme.secondary : scheme.outline,
                  shape: BoxShape.circle)),
        ],
      ),
    );
  }
}

class AppChoicePill extends StatelessWidget {
  const AppChoicePill(
      {required this.label,
      required this.selected,
      required this.onTap,
      super.key});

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
                width: selected ? 1.5 : 1),
          ),
          child: Text(label,
              style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  color:
                      selected ? scheme.onPrimaryContainer : scheme.onSurface,
                  fontWeight: FontWeight.w800)),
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
    return LayoutBuilder(
      builder: (context, constraints) {
        const actionsWidth = 86.0;
        final brandWidth = (constraints.maxWidth - actionsWidth)
            .clamp(170.0, 220.0)
            .toDouble();
        return SizedBox(
          height: 76,
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Positioned.fill(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    SizedBox(width: brandWidth),
                    const Spacer(),
                    IconButton(
                      tooltip: 'Thông báo',
                      onPressed: onOpenNotifications,
                      icon: Badge(
                        isLabelVisible: unreadNotificationCount > 0,
                        label: Text('$unreadNotificationCount'),
                        child: const Icon(Icons.notifications_none_rounded),
                      ),
                    ),
                    const SizedBox(width: 4),
                    InkWell(
                      borderRadius: BorderRadius.circular(24),
                      onTap: onOpenProfile,
                      child: CircleAvatar(
                        radius: 17,
                        backgroundColor: scheme.primary,
                        child: Text(
                          initials,
                          style: TextStyle(
                            color: scheme.onPrimary,
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Positioned(
                left: 0,
                top: 0,
                width: brandWidth,
                height: 76,
                child: AppBrand(width: brandWidth, height: 76),
              ),
            ],
          ),
        );
      },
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
    super.key,
  });

  final int selectedIndex;
  final ValueChanged<int> onDestinationSelected;
  final List<AppNavigationDestination> destinations;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return SafeArea(
      top: false,
      child: LayoutBuilder(
        builder: (context, constraints) => SizedBox(
          height: 72,
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Positioned.fill(
                child: ColoredBox(
                  color: Theme.of(context).scaffoldBackgroundColor,
                ),
              ),
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                child: PhysicalShape(
                  clipper: const _CenterNotchClipper(),
                  color: scheme.surface,
                  elevation: 4,
                  shadowColor: Colors.black.withValues(alpha: .10),
                  child: const SizedBox.expand(),
                ),
              ),
              Positioned.fill(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (var index = 0; index < destinations.length; index++)
                      Expanded(
                        child: index == 2
                            ? _CenterNavigationItem(
                                destination: destinations[index],
                                selected: selectedIndex == index,
                                onTap: () => onDestinationSelected(index),
                                color: scheme.primary,
                                inactiveColor: scheme.onSurfaceVariant,
                              )
                            : _NavigationItem(
                                destination: destinations[index],
                                selected: selectedIndex == index,
                                onTap: () => onDestinationSelected(index),
                                color: scheme.primary,
                                inactiveColor: scheme.onSurfaceVariant,
                              ),
                      ),
                  ],
                ),
              ),
              if (destinations.length > 2)
                Positioned(
                  top: -4,
                  left: (constraints.maxWidth - 58) / 2,
                  width: 58,
                  height: 58,
                  child: _HomeNavigationButton(
                    destination: destinations[2],
                    selected: selectedIndex == 2,
                    onTap: () => onDestinationSelected(2),
                    color: scheme.primary,
                    inactiveColor: scheme.onSurfaceVariant,
                    surfaceColor: scheme.surface,
                    borderColor: scheme.outlineVariant,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NavigationItem extends StatelessWidget {
  const _NavigationItem({
    required this.destination,
    required this.selected,
    required this.onTap,
    required this.color,
    required this.inactiveColor,
  });

  final AppNavigationDestination destination;
  final bool selected;
  final VoidCallback onTap;
  final Color color;
  final Color inactiveColor;

  @override
  Widget build(BuildContext context) {
    final itemColor = selected ? color : inactiveColor;
    return Semantics(
      button: true,
      selected: selected,
      label: destination.label,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.only(top: 25, bottom: 9),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              IconTheme(
                data: IconThemeData(color: itemColor, size: 22),
                child: selected ? destination.selectedIcon : destination.icon,
              ),
              const SizedBox(height: 2),
              Text(
                destination.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: itemColor,
                      fontSize: 11,
                      height: 1.1,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CenterNavigationItem extends StatelessWidget {
  const _CenterNavigationItem({
    required this.destination,
    required this.selected,
    required this.onTap,
    required this.color,
    required this.inactiveColor,
  });

  final AppNavigationDestination destination;
  final bool selected;
  final VoidCallback onTap;
  final Color color;
  final Color inactiveColor;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: selected,
        label: destination.label,
        child: InkWell(
          onTap: onTap,
          child: Align(
            alignment: Alignment.bottomCenter,
            child: Padding(
              padding: const EdgeInsets.only(bottom: 3),
              child: Text(
                destination.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: selected ? color : inactiveColor,
                      fontSize: 11,
                      height: 1.1,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    ),
              ),
            ),
          ),
        ),
      );
}

class _HomeNavigationButton extends StatelessWidget {
  const _HomeNavigationButton({
    required this.destination,
    required this.selected,
    required this.onTap,
    required this.color,
    required this.inactiveColor,
    required this.surfaceColor,
    required this.borderColor,
  });

  final AppNavigationDestination destination;
  final bool selected;
  final VoidCallback onTap;
  final Color color;
  final Color inactiveColor;
  final Color surfaceColor;
  final Color borderColor;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: destination.label,
        child: Material(
          color: surfaceColor,
          shape: const CircleBorder(),
          elevation: 5,
          shadowColor: Colors.black.withValues(alpha: .16),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.all(4),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: selected ? color : surfaceColor,
                  shape: BoxShape.circle,
                  border: selected
                      ? null
                      : Border.all(color: borderColor.withValues(alpha: .65)),
                ),
                child: Center(
                  child: IconTheme(
                    data: IconThemeData(
                      color: selected ? Colors.white : inactiveColor,
                      size: 25,
                    ),
                    child:
                        selected ? destination.selectedIcon : destination.icon,
                  ),
                ),
              ),
            ),
          ),
        ),
      );
}

class _CenterNotchClipper extends CustomClipper<Path> {
  const _CenterNotchClipper();

  @override
  Path getClip(Size size) {
    final center = size.width / 2;
    final notchHalfWidth = size.width * .148;
    final edgeY = size.height * .18;
    final archY = size.height * .02;
    final path = Path()
      ..moveTo(0, edgeY)
      ..lineTo(center - notchHalfWidth, edgeY)
      ..cubicTo(
        center - notchHalfWidth * .71,
        edgeY,
        center - notchHalfWidth * .568,
        archY,
        center,
        archY,
      )
      ..cubicTo(
        center + notchHalfWidth * .568,
        archY,
        center + notchHalfWidth * .71,
        edgeY,
        center + notchHalfWidth,
        edgeY,
      )
      ..lineTo(size.width, edgeY)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    return path;
  }

  @override
  bool shouldReclip(covariant _CenterNotchClipper oldClipper) => false;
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
                Text(title,
                    style: Theme.of(context)
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.w800)),
                if (subtitle != null) ...[
                  const SizedBox(height: 4),
                  Text(subtitle!,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color:
                              Theme.of(context).colorScheme.onSurfaceVariant)),
                ],
              ],
            ),
          ),
          if (actionLabel != null && onAction != null)
            TextButton(onPressed: onAction, child: Text(actionLabel!)),
        ],
      );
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
            fontWeight: FontWeight.w700),
      );
}

class AppSignalTile extends StatelessWidget {
  const AppSignalTile(
      {required this.icon,
      required this.label,
      required this.value,
      super.key});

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
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, size: 18, color: scheme.primary),
        const SizedBox(height: 6),
        Text(label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context)
                .textTheme
                .labelSmall
                ?.copyWith(fontWeight: FontWeight.w700)),
        const SizedBox(height: 2),
        Text(value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context)
                .textTheme
                .labelSmall
                ?.copyWith(color: scheme.onSurfaceVariant)),
      ]),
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
                    Text(label,
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: Theme.of(context)
                                .colorScheme
                                .onSurfaceVariant)),
                    const SizedBox(height: 4),
                    Text(value,
                        style: Theme.of(context)
                            .textTheme
                            .headlineSmall
                            ?.copyWith(fontWeight: FontWeight.w900)),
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
    final scheme = Theme.of(context).colorScheme;
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(
                color: scheme.primaryContainer,
                borderRadius: BorderRadius.circular(24),
              ),
              child: Icon(icon, size: 32, color: scheme.primary),
            ),
            const SizedBox(height: 16),
            Text(title,
                textAlign: TextAlign.center,
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            Text(message,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant)),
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
          leading: Icon(Icons.error_outline,
              color: Theme.of(context).colorScheme.error),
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
              Row(children: [
                Expanded(
                    child: Text(title,
                        style: Theme.of(context)
                            .textTheme
                            .titleMedium
                            ?.copyWith(fontWeight: FontWeight.w800))),
                Text(value,
                    style: Theme.of(context)
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.w900)),
              ]),
              const SizedBox(height: 12),
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: LinearProgressIndicator(
                  value: progress.clamp(0, 1),
                  minHeight: 8,
                  backgroundColor: Theme.of(context)
                      .colorScheme
                      .surface
                      .withValues(alpha: 0.55),
                ),
              ),
              if (subtitle != null) ...[
                const SizedBox(height: 8),
                Text(subtitle!,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color:
                            Theme.of(context).colorScheme.onPrimaryContainer)),
              ],
            ],
          ),
        ),
      );
}
