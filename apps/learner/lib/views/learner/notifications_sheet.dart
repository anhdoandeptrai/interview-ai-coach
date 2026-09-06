import 'package:flutter/material.dart';

import '../../viewmodels/learner_view_model.dart';
import '../../core/i18n/app_localizations.dart';

class NotificationsSheet extends StatelessWidget {
  const NotificationsSheet({required this.viewModel, this.onOpenJobs, super.key});
  final LearnerViewModel viewModel;
  final VoidCallback? onOpenJobs;

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: viewModel,
        builder: (context, _) => SafeArea(
          child: SizedBox(
            height: MediaQuery.sizeOf(context).height * .72,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Expanded(child: Text(context.tr('common-notifications'), style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800))),
                  if (viewModel.unreadNotificationCount > 0)
                    TextButton(onPressed: viewModel.markAllNotificationsRead, child: Text(context.tr('notifications-mark-all-read'))),
                ]),
                const SizedBox(height: 8),
                Expanded(
                  child: viewModel.notificationsLoading
                      ? const Center(child: CircularProgressIndicator())
                      : viewModel.notifications.isEmpty
                          ? Center(child: Text(context.tr('notifications-caught-up')))
                          : ListView.separated(
                              itemCount: viewModel.notifications.length,
                              separatorBuilder: (_, __) => const SizedBox(height: 8),
                              itemBuilder: (context, index) {
                                final notification = viewModel.notifications[index];
                                final unread = notification.readAt == null;
                                return Card.filled(
                                  color: unread ? Theme.of(context).colorScheme.primaryContainer : null,
                                  child: ListTile(
                                    leading: Icon(_iconFor(notification.type)),
                                    title: Text(notification.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                                    subtitle: Text(notification.body),
                                    trailing: unread ? const Icon(Icons.circle, size: 10) : null,
                                    onTap: unread ? () async {
                                      await viewModel.markNotificationRead(notification.id);
                                      if (!context.mounted) return;
                                      if (notification.data?['action'] == 'INTERVIEW_INVITE' && onOpenJobs != null) {
                                        Navigator.of(context).pop();
                                        onOpenJobs!();
                                      }
                                    } : null,
                                  ),
                                );
                              },
                            ),
                ),
              ]),
            ),
          ),
        ),
      );

  IconData _iconFor(String type) => switch (type) {
        'MESSAGE' => Icons.forum_outlined,
        'APPLICATION_STATUS' => Icons.work_outline,
        'PRACTICE_READY' => Icons.auto_awesome_outlined,
        'ORGANIZATION_STATUS' => Icons.verified_outlined,
        _ => Icons.notifications_none_outlined,
      };
}
