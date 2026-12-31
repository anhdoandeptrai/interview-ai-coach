import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class NotificationsSheet extends StatefulWidget {
  const NotificationsSheet({
    required this.viewModel,
    this.onOpenJobs,
    this.onOpenConversation,
    super.key,
  });

  final LearnerViewModel viewModel;
  final VoidCallback? onOpenJobs;
  final Future<void> Function(String conversationId)? onOpenConversation;

  @override
  State<NotificationsSheet> createState() => _NotificationsSheetState();
}

class _NotificationsSheetState extends State<NotificationsSheet> {
  String _filter = 'all';
  bool _markingAll = false;
  final _opening = <String>{};

  Future<void> _markAll() async {
    if (_markingAll) return;
    setState(() => _markingAll = true);
    try {
      await widget.viewModel.markAllNotificationsRead();
    } finally {
      if (mounted) setState(() => _markingAll = false);
    }
  }

  Future<void> _open(AppNotification notification) async {
    if (_opening.contains(notification.id)) return;
    _opening.add(notification.id);
    try {
      if (notification.readAt == null) {
        await widget.viewModel.markNotificationRead(notification.id);
      }
      if (!mounted) return;
      final id = notification.data?['conversationId'];
      if (notification.type == 'MESSAGE' &&
          id is String &&
          widget.onOpenConversation != null) {
        Navigator.of(context).pop();
        await widget.onOpenConversation!(id);
      } else if (notification.data?['action'] == 'INTERVIEW_INVITE' &&
          widget.onOpenJobs != null) {
        Navigator.of(context).pop();
        widget.onOpenJobs!();
      } else {
        // Feed rows are previews. Keep every existing payload readable even
        // when this notification type has no in-app destination.
        final isVi = Localizations.localeOf(context).languageCode == 'vi';
        await showDialog<void>(
          context: context,
          builder: (context) => AlertDialog(
            scrollable: true,
            title: Text(_localizedTitle(notification, isVi)),
            content: SelectableText(notification.body),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: Text(context.tr('common-close')),
              )
            ],
          ),
        );
      }
    } finally {
      _opening.remove(notification.id);
    }
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: widget.viewModel,
        builder: (context, _) {
          final model = widget.viewModel;
          final scheme = Theme.of(context).colorScheme;
          final dark = Theme.of(context).brightness == Brightness.dark;
          final isVi = Localizations.localeOf(context).languageCode == 'vi';
          final visible = model.notifications
              .where((notification) => switch (_filter) {
                    'unread' => notification.readAt == null,
                    'jobs' => _isJobNotification(notification.type),
                    'practice' => notification.type == 'PRACTICE_READY',
                    _ => true,
                  })
              .toList();
          final filters = [
            (
              'all',
              context.tr('notifications-filter-all'),
              model.notifications.length
            ),
            (
              'unread',
              context.tr('notifications-filter-unread'),
              model.unreadNotificationCount
            ),
            (
              'jobs',
              context.tr('notifications-filter-jobs'),
              model.notifications
                  .where((item) => _isJobNotification(item.type))
                  .length
            ),
            (
              'practice',
              context.tr('notifications-filter-practice'),
              model.notifications
                  .where((item) => item.type == 'PRACTICE_READY')
                  .length
            ),
          ];
          final entries = _buildGroupedEntries(visible, isVi);
          final selectedChipBg =
              dark ? scheme.primary : const Color(0xFF0F172A);
          final selectedChipFg = dark ? scheme.onPrimary : Colors.white;

          return SafeArea(
            top: false,
            child: RefreshIndicator(
              onRefresh: model.loadNotifications,
              child: CustomScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                slivers: [
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 4, 20, 0),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  context.tr('common-notifications'),
                                  style: Theme.of(context)
                                      .textTheme
                                      .headlineSmall
                                      ?.copyWith(
                                        fontFamily:
                                            'packages/interview_mobile_ui/SpaceGrotesk',
                                        fontSize: 23,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: -.3,
                                      ),
                                ),
                              ),
                              Material(
                                color: dark
                                    ? scheme.surfaceContainerHigh
                                    : const Color(0xFFF3F5F9),
                                shape: const CircleBorder(),
                                child: IconButton(
                                  tooltip: context.tr('common-close'),
                                  constraints: const BoxConstraints(
                                      minWidth: 38, minHeight: 38),
                                  onPressed: () => Navigator.of(context).pop(),
                                  icon: Icon(Icons.close_rounded,
                                      size: 19, color: scheme.onSurface),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          SizedBox(
                            width: double.infinity,
                            child: Wrap(
                              spacing: 8,
                              runSpacing: 4,
                              alignment: WrapAlignment.spaceBetween,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                AppAnimatedValue(
                                  value: model.unreadNotificationCount,
                                  child: Text(
                                    context.tr('notifications-unread-count', {
                                      'count': model.unreadNotificationCount
                                    }),
                                    style: Theme.of(context)
                                        .textTheme
                                        .bodyMedium
                                        ?.copyWith(
                                          color: scheme.onSurfaceVariant,
                                          fontSize: 13,
                                        ),
                                  ),
                                ),
                                if (model.unreadNotificationCount > 0)
                                  TextButton.icon(
                                    key: const ValueKey(
                                        'notifications-mark-all'),
                                    onPressed: _markingAll ? null : _markAll,
                                    style: TextButton.styleFrom(
                                      minimumSize: const Size(0, 36),
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 8, vertical: 6),
                                      tapTargetSize:
                                          MaterialTapTargetSize.shrinkWrap,
                                    ),
                                    icon: const Icon(Icons.done_all_rounded,
                                        size: 17),
                                    label: Text(
                                      context.tr('notifications-mark-all-read'),
                                      style: const TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                          SingleChildScrollView(
                            scrollDirection: Axis.horizontal,
                            child: Row(
                              children: [
                                for (final (key, label, count) in filters)
                                  Padding(
                                    padding: const EdgeInsets.only(right: 8),
                                    child: ChoiceChip(
                                      key:
                                          ValueKey('notifications-filter-$key'),
                                      showCheckmark: false,
                                      label: Text('$label $count'),
                                      selected: _filter == key,
                                      selectedColor: selectedChipBg,
                                      backgroundColor: dark
                                          ? scheme.surfaceContainerHigh
                                          : const Color(0xFFF3F5F9),
                                      side: BorderSide.none,
                                      labelStyle: Theme.of(context)
                                          .textTheme
                                          .labelMedium
                                          ?.copyWith(
                                            color: _filter == key
                                                ? selectedChipFg
                                                : scheme.onSurfaceVariant,
                                            fontWeight: _filter == key
                                                ? FontWeight.w700
                                                : FontWeight.w600,
                                          ),
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 10, vertical: 6),
                                      visualDensity: VisualDensity.compact,
                                      onSelected: (_) =>
                                          setState(() => _filter = key),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                          Divider(
                            height: 1,
                            color: dark
                                ? scheme.outlineVariant.withValues(alpha: .35)
                                : const Color(0xFFE8EDF3),
                          ),
                        ],
                      ),
                    ),
                  ),
                  SliverPadding(
                    padding: const EdgeInsets.only(bottom: 24),
                    sliver: model.notificationsLoading || visible.isEmpty
                        ? SliverToBoxAdapter(
                            child: Padding(
                              padding:
                                  const EdgeInsets.fromLTRB(16, 18, 16, 18),
                              child: model.notificationsLoading
                                  ? AppLoadingList(
                                      label:
                                          context.tr('common-loading-content'))
                                  : AppReveal(
                                      child: AppEmptyState(
                                        icon: model.notifications.isEmpty
                                            ? Icons
                                                .notifications_active_outlined
                                            : Icons.filter_alt_off_outlined,
                                        title: context.tr(
                                            model.notifications.isEmpty
                                                ? 'notifications-caught-up'
                                                : 'notifications-no-matches'),
                                        message: context
                                            .tr('notifications-empty-hint'),
                                      ),
                                    ),
                            ),
                          )
                        : SliverList.builder(
                            itemCount: entries.length,
                            itemBuilder: (context, index) {
                              final entry = entries[index];
                              if (entry.header != null) {
                                return Padding(
                                  padding: EdgeInsets.fromLTRB(
                                      20, index == 0 ? 12 : 18, 20, 6),
                                  child: Semantics(
                                      header: true,
                                      child: Text(
                                        entry.header!,
                                        style: Theme.of(context)
                                            .textTheme
                                            .labelMedium
                                            ?.copyWith(
                                              color: scheme.onSurfaceVariant,
                                              fontSize: 12,
                                              fontWeight: FontWeight.w700,
                                            ),
                                      )),
                                );
                              }
                              final notification = entry.notification!;
                              final unread = notification.readAt == null;
                              final displayTitle =
                                  _localizedTitle(notification, isVi);
                              final relTime =
                                  _relativeTime(notification.createdAt, isVi);

                              return AppReveal(
                                key: ValueKey(notification.id),
                                delayMilliseconds: index.clamp(0, 4) * 20,
                                child: Column(
                                  children: [
                                    Material(
                                      color: unread
                                          ? (dark
                                              ? scheme.primaryContainer
                                                  .withValues(alpha: .2)
                                              : const Color(0xFFF4F7FD))
                                          : scheme.surface,
                                      child: InkWell(
                                        onTap: () => _open(notification),
                                        child: Padding(
                                          padding: const EdgeInsets.symmetric(
                                              horizontal: 20, vertical: 14),
                                          child: Row(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Container(
                                                width: 38,
                                                height: 38,
                                                decoration: BoxDecoration(
                                                  color: unread
                                                      ? (dark
                                                          ? scheme
                                                              .primaryContainer
                                                          : const Color(
                                                              0xFFE8EFFC))
                                                      : (dark
                                                          ? scheme
                                                              .surfaceContainerHigh
                                                          : const Color(
                                                              0xFFF3F5F9)),
                                                  shape: BoxShape.circle,
                                                ),
                                                child: Icon(
                                                  _iconFor(notification.type),
                                                  color: unread
                                                      ? scheme.primary
                                                      : scheme.onSurfaceVariant,
                                                  size: 19,
                                                ),
                                              ),
                                              const SizedBox(width: 12),
                                              Expanded(
                                                child: Column(
                                                  crossAxisAlignment:
                                                      CrossAxisAlignment.start,
                                                  children: [
                                                    Row(
                                                      crossAxisAlignment:
                                                          CrossAxisAlignment
                                                              .start,
                                                      children: [
                                                        Expanded(
                                                          child: Text(
                                                            displayTitle,
                                                            maxLines: 1,
                                                            overflow:
                                                                TextOverflow
                                                                    .ellipsis,
                                                            style: Theme.of(
                                                                    context)
                                                                .textTheme
                                                                .titleSmall
                                                                ?.copyWith(
                                                                  fontSize: 14,
                                                                  fontWeight: unread
                                                                      ? FontWeight
                                                                          .w800
                                                                      : FontWeight
                                                                          .w600,
                                                                ),
                                                          ),
                                                        ),
                                                        const SizedBox(
                                                            width: 8),
                                                        Row(
                                                          mainAxisSize:
                                                              MainAxisSize.min,
                                                          children: [
                                                            Text(
                                                              relTime,
                                                              style: Theme.of(
                                                                      context)
                                                                  .textTheme
                                                                  .labelSmall
                                                                  ?.copyWith(
                                                                    color: scheme
                                                                        .onSurfaceVariant,
                                                                    fontSize:
                                                                        11.5,
                                                                  ),
                                                            ),
                                                            if (unread) ...[
                                                              const SizedBox(
                                                                  width: 6),
                                                              Container(
                                                                width: 7,
                                                                height: 7,
                                                                decoration:
                                                                    BoxDecoration(
                                                                  color: scheme
                                                                      .primary,
                                                                  shape: BoxShape
                                                                      .circle,
                                                                ),
                                                              ),
                                                            ],
                                                          ],
                                                        ),
                                                      ],
                                                    ),
                                                    const SizedBox(height: 4),
                                                    Text(
                                                      notification.body,
                                                      maxLines: 3,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      style: Theme.of(context)
                                                          .textTheme
                                                          .bodySmall
                                                          ?.copyWith(
                                                            color: scheme
                                                                .onSurfaceVariant,
                                                            fontSize: 13,
                                                            height: 1.42,
                                                          ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ),
                                    ),
                                    Divider(
                                      height: 1,
                                      indent: 70,
                                      endIndent: 20,
                                      color: dark
                                          ? scheme.outlineVariant
                                              .withValues(alpha: .3)
                                          : const Color(0xFFEEF2F6),
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                  ),
                ],
              ),
            ),
          );
        },
      );

  List<_NotificationListEntry> _buildGroupedEntries(
      List<AppNotification> items, bool isVi) {
    final now = DateTime.now();
    final today = DateUtils.dateOnly(now);
    final yesterday = today.subtract(const Duration(days: 1));
    final entries = <_NotificationListEntry>[];
    String? lastGroup;
    // Sort a copy for presentation; do not depend on API ordering or mutate
    // the view model's feed when changing filters.
    final sorted = [...items]
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    for (final item in sorted) {
      final date = DateUtils.dateOnly(item.createdAt.toLocal());
      final group = date == today
          ? (isVi ? 'Hôm nay' : 'Today')
          : date == yesterday
              ? (isVi ? 'Hôm qua' : 'Yesterday')
              : (isVi ? 'Trước đó' : 'Earlier');
      if (group != lastGroup) {
        entries.add(_NotificationListEntry.header(group));
        lastGroup = group;
      }
      entries.add(_NotificationListEntry.item(item));
    }
    return entries;
  }

  String _localizedTitle(AppNotification notification, bool isVi) {
    if (!isVi) return notification.title;
    final normalized = notification.title.trim().toLowerCase();
    return switch (normalized) {
      'new recruiter message' => 'Tin nhắn mới từ nhà tuyển dụng',
      'new message' => 'Tin nhắn mới',
      'interview invitation' => 'Thư mời phỏng vấn',
      'application status updated' => 'Cập nhật trạng thái ứng tuyển',
      'practice session ready' => 'Buổi luyện tập đã sẵn sàng',
      _ => notification.title,
    };
  }

  String _relativeTime(DateTime createdAt, bool isVi) {
    final local = createdAt.toLocal();
    final diff = DateTime.now().difference(local);
    if (diff.inMinutes < 1) return isVi ? 'Vừa xong' : 'Now';
    if (diff.inMinutes < 60) {
      return isVi ? '${diff.inMinutes}p' : '${diff.inMinutes}m';
    }
    if (diff.inHours < 24) {
      return isVi ? '${diff.inHours}g' : '${diff.inHours}h';
    }
    if (diff.inDays == 1) return isVi ? 'Hôm qua' : '1d';
    if (diff.inDays < 7) {
      return isVi ? '${diff.inDays}n' : '${diff.inDays}d';
    }
    final dd = local.day.toString().padLeft(2, '0');
    final mm = local.month.toString().padLeft(2, '0');
    return '$dd/$mm';
  }

  bool _isJobNotification(String type) =>
      type.contains('JOB') ||
      type.contains('APPLICATION') ||
      type.contains('INTERVIEW') ||
      type.contains('ORGANIZATION');

  IconData _iconFor(String type) => switch (type) {
        'MESSAGE' => Icons.forum_outlined,
        'APPLICATION_STATUS' => Icons.work_outline_rounded,
        'PRACTICE_READY' => Icons.auto_awesome_outlined,
        'ORGANIZATION_STATUS' => Icons.verified_outlined,
        _ => Icons.notifications_none_rounded,
      };
}

class _NotificationListEntry {
  const _NotificationListEntry._({this.header, this.notification});

  factory _NotificationListEntry.header(String title) =>
      _NotificationListEntry._(header: title);

  factory _NotificationListEntry.item(AppNotification item) =>
      _NotificationListEntry._(notification: item);

  final String? header;
  final AppNotification? notification;
}
