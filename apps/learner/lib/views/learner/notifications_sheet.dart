import 'package:flutter/material.dart';

import '../../viewmodels/learner_view_model.dart';
import '../../core/i18n/app_localizations.dart';

class NotificationsSheet extends StatefulWidget {
  const NotificationsSheet(
      {required this.viewModel,
      this.onOpenJobs,
      this.onOpenConversation,
      super.key});
  final LearnerViewModel viewModel;
  final VoidCallback? onOpenJobs;
  final Future<void> Function(String conversationId)? onOpenConversation;

  @override
  State<NotificationsSheet> createState() => _NotificationsSheetState();
}

class _NotificationsSheetState extends State<NotificationsSheet> {
  String _filter = 'all';

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: widget.viewModel,
        builder: (context, _) {
          final viewModel = widget.viewModel;
          final visible = viewModel.notifications.where((notification) {
            if (_filter == 'unread') return notification.readAt == null;
            if (_filter == 'jobs') return _isJobNotification(notification.type);
            if (_filter == 'practice') {
              return notification.type == 'PRACTICE_READY';
            }
            return true;
          }).toList();
          final filters = [
            (
              'all',
              context.tr('notifications-filter-all'),
              viewModel.notifications.length
            ),
            (
              'unread',
              context.tr('notifications-filter-unread'),
              viewModel.unreadNotificationCount
            ),
            (
              'jobs',
              context.tr('notifications-filter-jobs'),
              viewModel.notifications
                  .where((item) => _isJobNotification(item.type))
                  .length
            ),
            (
              'practice',
              context.tr('notifications-filter-practice'),
              viewModel.notifications
                  .where((item) => item.type == 'PRACTICE_READY')
                  .length
            ),
          ];
          return SafeArea(
            child: SizedBox(
              height: MediaQuery.sizeOf(context).height * .76,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(children: [
                      Expanded(
                        child: Text(context.tr('common-notifications'),
                            style: Theme.of(context)
                                .textTheme
                                .titleLarge
                                ?.copyWith(fontWeight: FontWeight.w800)),
                      ),
                      if (viewModel.unreadNotificationCount > 0)
                        TextButton(
                          onPressed: viewModel.markAllNotificationsRead,
                          child:
                              Text(context.tr('notifications-mark-all-read')),
                        ),
                      IconButton(
                        tooltip: context.tr('common-close'),
                        onPressed: () => Navigator.of(context).pop(),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ]),
                    const SizedBox(height: 4),
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: filters.map((filter) {
                          final (key, label, count) = filter;
                          return Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: ChoiceChip(
                              label: Text('$label  $count'),
                              selected: _filter == key,
                              onSelected: (_) => setState(() => _filter = key),
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Expanded(
                      child: viewModel.notificationsLoading
                          ? const Center(child: CircularProgressIndicator())
                          : visible.isEmpty
                              ? Center(
                                  child: Text(context.tr(
                                      viewModel.notifications.isEmpty
                                          ? 'notifications-caught-up'
                                          : 'notifications-no-matches')))
                              : RefreshIndicator(
                                  onRefresh: viewModel.loadNotifications,
                                  child: ListView.separated(
                                    padding: const EdgeInsets.only(top: 4),
                                    physics:
                                        const AlwaysScrollableScrollPhysics(),
                                    itemCount: visible.length,
                                    separatorBuilder: (_, __) =>
                                        const SizedBox(height: 8),
                                    itemBuilder: (context, index) {
                                      final notification = visible[index];
                                      final unread =
                                          notification.readAt == null;
                                      return Card.outlined(
                                        child: ListTile(
                                          leading: Icon(
                                            _iconFor(notification.type),
                                            color: unread
                                                ? Theme.of(context)
                                                    .colorScheme
                                                    .primary
                                                : Theme.of(context)
                                                    .colorScheme
                                                    .onSurfaceVariant,
                                          ),
                                          title: Text(notification.title,
                                              style: const TextStyle(
                                                  fontWeight: FontWeight.w700)),
                                          subtitle: Text(notification.body),
                                          trailing: unread
                                              ? Icon(Icons.circle,
                                                  size: 9,
                                                  color: Theme.of(context)
                                                      .colorScheme
                                                      .primary)
                                              : null,
                                          onTap: () async {
                                            if (unread) {
                                              await viewModel
                                                  .markNotificationRead(
                                                      notification.id);
                                            }
                                            if (!context.mounted) return;
                                            final conversationId = notification
                                                .data?['conversationId'];
                                            if (notification.type ==
                                                    'MESSAGE' &&
                                                conversationId is String &&
                                                widget.onOpenConversation !=
                                                    null) {
                                              Navigator.of(context).pop();
                                              await widget.onOpenConversation!(
                                                  conversationId);
                                            } else if (notification
                                                        .data?['action'] ==
                                                    'INTERVIEW_INVITE' &&
                                                widget.onOpenJobs != null) {
                                              Navigator.of(context).pop();
                                              widget.onOpenJobs!();
                                            }
                                          },
                                        ),
                                      );
                                    },
                                  ),
                                ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      );

  bool _isJobNotification(String type) =>
      type.contains('JOB') ||
      type.contains('APPLICATION') ||
      type.contains('INTERVIEW') ||
      type.contains('ORGANIZATION');

  IconData _iconFor(String type) => switch (type) {
        'MESSAGE' => Icons.forum_outlined,
        'APPLICATION_STATUS' => Icons.work_outline,
        'PRACTICE_READY' => Icons.auto_awesome_outlined,
        'ORGANIZATION_STATUS' => Icons.verified_outlined,
        _ => Icons.notifications_none_outlined,
      };
}
