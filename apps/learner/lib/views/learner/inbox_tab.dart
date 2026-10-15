import 'dart:async';

import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class InboxTab extends StatefulWidget {
  const InboxTab({
    required this.viewModel,
    required this.onOpenNotifications,
    required this.unreadNotificationCount,
    required this.initials,
    required this.onOpenProfile,
    this.onOpenConversation,
    super.key,
  });

  final LearnerViewModel viewModel;
  final Future<void> Function() onOpenNotifications;
  final int unreadNotificationCount;
  final String initials;
  final VoidCallback onOpenProfile;
  final Future<void> Function(Conversation conversation)? onOpenConversation;

  @override
  State<InboxTab> createState() => _InboxTabState();
}

class _InboxTabState extends State<InboxTab> {
  final TextEditingController _searchController = TextEditingController();
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final viewModel = widget.viewModel;
    if (viewModel.conversationsLoading) {
      return SafeArea(
        child: Column(
          children: [
            const Expanded(child: Center(child: CircularProgressIndicator())),
          ],
        ),
      );
    }
    if (viewModel.conversations.isEmpty) {
      return SafeArea(
        child: ListView(
          padding: AppUi.pagePadding,
          children: [
            AppTopBar(
                title: context.tr('nav-inbox'),
                subtitle: context.tr('inbox-dock-hint')),
            const SizedBox(height: 18),
            AppEmptyState(
              icon: Icons.forum_outlined,
              title: context.tr('inbox-empty-title'),
              message: context.tr('inbox-empty-message'),
            ),
          ],
        ),
      );
    }
    return SafeArea(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: AppTopBar(
              title: context.tr('nav-inbox'),
              subtitle: context.tr('inbox-dock-hint'),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: TextField(
              controller: _searchController,
              onChanged: (value) => setState(() => _query = value.trim()),
              decoration: InputDecoration(
                hintText: context.tr('inbox-search-placeholder'),
                prefixIcon: const Icon(Icons.search_rounded),
                suffixIcon: _query.isEmpty
                    ? null
                    : IconButton(
                        tooltip: context.tr('common-clear'),
                        onPressed: () {
                          _searchController.clear();
                          setState(() => _query = '');
                        },
                        icon: const Icon(Icons.close_rounded),
                      ),
              ),
            ),
          ),
          Expanded(
            child: Builder(builder: (context) {
              final query = _query.toLowerCase();
              final conversations = viewModel.conversations.where((item) {
                if (query.isEmpty) return true;
                final people = item.participants
                    .map((participant) => participant.displayName)
                    .join(' ');
                final searchable = [
                  item.opportunityTitle ?? '',
                  people,
                  item.preview?.body ?? '',
                ].join(' ').toLowerCase();
                return searchable.contains(query);
              }).toList();
              if (conversations.isEmpty) {
                return ListView(
                  padding: const EdgeInsets.fromLTRB(16, 20, 16, 24),
                  children: [
                    AppEmptyState(
                      icon: Icons.search_off_rounded,
                      title: context.tr('inbox-search-empty-title'),
                      message: context.tr('inbox-search-empty-message'),
                    ),
                  ],
                );
              }
              return ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                itemCount: conversations.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (context, index) {
                  final conversation = conversations[index];
                  final people = conversation.participants
                      .map((participant) => participant.displayName)
                      .join(', ');
                  return Card.outlined(
                    child: ListTile(
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 14, vertical: 6),
                      leading: CircleAvatar(
                          backgroundColor:
                              Theme.of(context).colorScheme.primaryContainer,
                          child: Icon(
                              conversation.type == 'APPLICATION'
                                  ? Icons.work_outline
                                  : Icons.forum_outlined,
                              color: Theme.of(context)
                                  .colorScheme
                                  .onPrimaryContainer)),
                      title: Text(conversation.opportunityTitle ?? people,
                          maxLines: 1, overflow: TextOverflow.ellipsis),
                      subtitle: Text(
                          conversation.preview?.body ??
                              context.tr('inbox-start-conversation'),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis),
                      trailing: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          if (conversation.preview != null)
                            Text(
                              _formatMessageTime(
                                  conversation.preview!.createdAt),
                              style: Theme.of(context).textTheme.labelSmall,
                            ),
                          const SizedBox(height: 4),
                          const Icon(Icons.chevron_right),
                        ],
                      ),
                      onTap: () {
                        if (widget.onOpenConversation != null) {
                          widget.onOpenConversation!(conversation);
                          return;
                        }
                        showModalBottomSheet<void>(
                          context: context,
                          isScrollControlled: true,
                          useSafeArea: true,
                          builder: (_) => _ConversationSheet(
                              viewModel: viewModel, conversation: conversation),
                        );
                      },
                    ),
                  );
                },
              );
            }),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }
}

class ConversationPage extends StatelessWidget {
  const ConversationPage(
      {required this.viewModel, required this.conversation, super.key});

  final LearnerViewModel viewModel;
  final Conversation conversation;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
            title: Text(conversation.opportunityTitle ??
                context.tr('inbox-conversation'))),
        body:
            _ConversationBody(viewModel: viewModel, conversation: conversation),
      );
}

class _ConversationSheet extends StatefulWidget {
  const _ConversationSheet(
      {required this.viewModel, required this.conversation});

  final LearnerViewModel viewModel;
  final Conversation conversation;

  @override
  State<_ConversationSheet> createState() => _ConversationSheetState();
}

class _ConversationSheetState extends State<_ConversationSheet> {
  final _controller = TextEditingController();

  @override
  void initState() {
    super.initState();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
        height: MediaQuery.sizeOf(context).height * .78,
        child: _ConversationBody(
            viewModel: widget.viewModel,
            conversation: widget.conversation,
            showHeader: true),
      );

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }
}

class _ConversationBody extends StatefulWidget {
  const _ConversationBody(
      {required this.viewModel,
      required this.conversation,
      this.showHeader = false});

  final LearnerViewModel viewModel;
  final Conversation conversation;
  final bool showHeader;

  @override
  State<_ConversationBody> createState() => _ConversationBodyState();
}

class _ConversationBodyState extends State<_ConversationBody> {
  final _controller = TextEditingController();
  Timer? _refreshTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      widget.viewModel.loadMessages(widget.conversation.id);
    });
    _refreshTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      widget.viewModel.refreshActiveMessages();
    });
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: widget.viewModel,
        builder: (context, _) => Padding(
          padding: EdgeInsets.fromLTRB(
              20, 16, 20, MediaQuery.viewInsetsOf(context).bottom + 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (widget.showHeader)
                Row(children: [
                  Expanded(
                      child: Text(
                          widget.conversation.opportunityTitle ??
                              context.tr('inbox-conversation'),
                          style: Theme.of(context)
                              .textTheme
                              .titleLarge
                              ?.copyWith(fontWeight: FontWeight.w800))),
                  IconButton(
                      onPressed: () => Navigator.pop(context),
                      icon: const Icon(Icons.close))
                ]),
              const Divider(),
              Expanded(
                child: widget.viewModel.messagesLoading
                    ? const Center(child: CircularProgressIndicator())
                    : widget.viewModel.activeMessages.isEmpty
                        ? Center(child: Text(context.tr('inbox-no-messages')))
                        : ListView.builder(
                            itemCount: widget.viewModel.activeMessages.length,
                            itemBuilder: (context, index) {
                              final message =
                                  widget.viewModel.activeMessages[index];
                              final isMine = message.senderId ==
                                  widget.viewModel.sessionUserId;
                              return Align(
                                alignment: isMine
                                    ? Alignment.centerRight
                                    : Alignment.centerLeft,
                                child: Container(
                                  constraints:
                                      const BoxConstraints(maxWidth: 320),
                                  margin: const EdgeInsets.only(bottom: 10),
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                      color: isMine
                                          ? Theme.of(context)
                                              .colorScheme
                                              .primaryContainer
                                          : Theme.of(context)
                                              .colorScheme
                                              .surfaceContainerHighest,
                                      borderRadius: BorderRadius.circular(16)),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Align(
                                        alignment: Alignment.centerLeft,
                                        child: Text(message.body),
                                      ),
                                      const SizedBox(height: 6),
                                      Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Text(
                                            _formatMessageTime(
                                                message.createdAt),
                                            style: Theme.of(context)
                                                .textTheme
                                                .labelSmall,
                                          ),
                                          if (isMine) ...[
                                            const SizedBox(width: 6),
                                            Icon(
                                              message.readAt != null
                                                  ? Icons.done_all_rounded
                                                  : Icons.check_rounded,
                                              size: 15,
                                              color: message.readAt != null
                                                  ? Theme.of(context)
                                                      .colorScheme
                                                      .primary
                                                  : Theme.of(context)
                                                      .colorScheme
                                                      .onSurfaceVariant,
                                            ),
                                            const SizedBox(width: 3),
                                            Text(
                                              context.tr(message.readAt != null
                                                  ? 'inbox-seen'
                                                  : 'inbox-sent'),
                                              style: Theme.of(context)
                                                  .textTheme
                                                  .labelSmall,
                                            ),
                                          ],
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
              ),
              Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                Expanded(
                    child: TextField(
                        controller: _controller,
                        minLines: 1,
                        maxLines: 4,
                        decoration: InputDecoration(
                            hintText: context.tr('inbox-write-message')))),
                const SizedBox(width: 8),
                IconButton.filled(
                    onPressed: () async {
                      final text = _controller.text;
                      _controller.clear();
                      await widget.viewModel
                          .sendMessage(widget.conversation.id, text);
                    },
                    icon: const Icon(Icons.send))
              ]),
            ],
          ),
        ),
      );

  @override
  void dispose() {
    _refreshTimer?.cancel();
    _controller.dispose();
    super.dispose();
  }
}

String _formatMessageTime(DateTime value) {
  final local = value.toLocal();
  final hour = local.hour.toString().padLeft(2, '0');
  final minute = local.minute.toString().padLeft(2, '0');
  return '$hour:$minute';
}
