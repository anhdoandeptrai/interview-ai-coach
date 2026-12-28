import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:file_picker/file_picker.dart';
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
    return SafeArea(
      bottom: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
            child: AppTopBar(
              title: context.tr('nav-inbox'),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 8),
            child: TextField(
              controller: _searchController,
              onChanged: (value) => setState(() => _query = value.trim()),
              decoration: InputDecoration(
                hintText: context.tr('inbox-search-placeholder'),
                prefixIcon: const Icon(Icons.search_rounded),
                filled: true,
                fillColor: Theme.of(context).colorScheme.surfaceContainerLow,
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
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(24),
                  borderSide: BorderSide.none,
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(24),
                  borderSide: BorderSide.none,
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(24),
                  borderSide: BorderSide(
                    color: Theme.of(context).colorScheme.primary,
                    width: 1.3,
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: viewModel.loadConversations,
              child: viewModel.conversationsLoading
                  ? ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      children: [
                        AppLoadingList(
                            label: context.tr('common-loading-content'))
                      ],
                    )
                  : _conversationList(context, viewModel),
            ),
          ),
        ],
      ),
    );
  }

  Widget _conversationList(BuildContext context, LearnerViewModel viewModel) {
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
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(14, 28, 14, 28),
        children: [
          AppReveal(
              child: AppEmptyState(
            icon: viewModel.conversations.isEmpty
                ? Icons.forum_outlined
                : Icons.search_off_rounded,
            title: context.tr(viewModel.conversations.isEmpty
                ? 'inbox-empty-title'
                : 'inbox-search-empty-title'),
            message: context.tr(viewModel.conversations.isEmpty
                ? 'inbox-empty-message'
                : 'inbox-search-empty-message'),
          )),
        ],
      );
    }
    return ListView.separated(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(
        14,
        4,
        14,
        AppUi.bottomContentPadding(context),
      ),
      itemCount: conversations.length,
      separatorBuilder: (_, __) => const SizedBox(height: 2),
      itemBuilder: (context, index) {
        final conversation = conversations[index];
        return AppReveal(
            key: ValueKey('conversation-${conversation.id}'),
            delayMilliseconds: index.clamp(0, 3) * 30,
            child: _ConversationListTile(
              conversation: conversation,
              sessionUserId: viewModel.sessionUserId,
              onTap: () {
                if (widget.onOpenConversation != null) {
                  widget.onOpenConversation!(conversation);
                  return;
                }
                showDialog<void>(
                  context: context,
                  builder: (_) => Dialog(
                    clipBehavior: Clip.antiAlias,
                    child: SizedBox(
                      width: 560,
                      height: MediaQuery.sizeOf(context).height * .82,
                      child: _ConversationSheet(
                          viewModel: viewModel, conversation: conversation),
                    ),
                  ),
                );
              },
            ));
      },
    );
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }
}

class _ConversationListTile extends StatelessWidget {
  const _ConversationListTile({
    required this.conversation,
    required this.sessionUserId,
    required this.onTap,
  });

  final Conversation conversation;
  final String sessionUserId;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final preview = conversation.preview;
    final people = conversation.participants
        .map((participant) => participant.displayName)
        .join(', ');
    final title = conversation.opportunityTitle ?? people;
    final mine = preview?.senderId == sessionUserId;
    final previewBody = preview == null
        ? context.tr('inbox-start-conversation')
        : preview.body.isNotEmpty
            ? preview.body
            : preview.attachments.isNotEmpty
                ? context.tr('inbox-image')
                : '';
    final previewText = preview == null
        ? context.tr('inbox-start-conversation')
        : '${mine ? '${context.tr('inbox-you-prefix')} ' : ''}$previewBody';
    final unread = preview != null && !mine && preview.readAt == null;
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: AnimatedContainer(
          duration: AppMotion.duration(context, 220),
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 11),
          decoration: BoxDecoration(
            color: unread
                ? scheme.primaryContainer.withValues(alpha: .4)
                : scheme.surface,
            border: Border.all(
                color: unread
                    ? scheme.primary.withValues(alpha: .25)
                    : scheme.outlineVariant),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Row(
            children: [
              CircleAvatar(
                radius: 23,
                backgroundColor: scheme.primaryContainer,
                child: Icon(
                  conversation.type == 'APPLICATION'
                      ? Icons.business_rounded
                      : Icons.person_rounded,
                  color: scheme.primary,
                  size: 24,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context)
                                  .textTheme
                                  .labelLarge
                                  ?.copyWith(fontWeight: FontWeight.w800)),
                        ),
                        if (preview != null) ...[
                          const SizedBox(width: 6),
                          Text(
                            _formatMessageTime(preview.createdAt),
                            style: Theme.of(context)
                                .textTheme
                                .labelSmall
                                ?.copyWith(color: scheme.onSurfaceVariant),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Expanded(
                          child: Text(previewText,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context)
                                  .textTheme
                                  .bodySmall
                                  ?.copyWith(
                                    color: unread
                                        ? scheme.onSurface
                                        : scheme.onSurfaceVariant,
                                    fontWeight: unread ? FontWeight.w700 : null,
                                  )),
                        ),
                        if (unread) ...[
                          const SizedBox(width: 8),
                          Container(
                            width: 8,
                            height: 8,
                            decoration: BoxDecoration(
                              color: scheme.primary,
                              shape: BoxShape.circle,
                            ),
                          ),
                        ],
                      ],
                    ),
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

class ConversationPage extends StatelessWidget {
  const ConversationPage(
      {required this.viewModel, required this.conversation, super.key});

  final LearnerViewModel viewModel;
  final Conversation conversation;

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: Theme.of(context).colorScheme.surface,
        appBar: AppBar(
          titleSpacing: 0,
          toolbarHeight: 68,
          elevation: 0,
          scrolledUnderElevation: 0,
          backgroundColor: Theme.of(context).colorScheme.surface,
          surfaceTintColor: Colors.transparent,
          foregroundColor: const Color(0xFF1C1E21),
          bottom: const PreferredSize(
            preferredSize: Size.fromHeight(1),
            child: Divider(height: 1, thickness: 1, color: Color(0xFFE4E6EB)),
          ),
          title: Row(
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: const Color(0xFFE4E6EB),
                child: Icon(Icons.business_rounded,
                    size: 20, color: Theme.of(context).colorScheme.primary),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      conversation.opportunityTitle ??
                          context.tr('inbox-conversation'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    Text(context.tr('inbox-recruiter-subtitle'),
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: Theme.of(context)
                                  .colorScheme
                                  .onSurfaceVariant,
                            )),
                  ],
                ),
              ),
            ],
          ),
        ),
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
  @override
  Widget build(BuildContext context) => SizedBox(
        child: _ConversationBody(
            viewModel: widget.viewModel,
            conversation: widget.conversation,
            showHeader: true),
      );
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
  final _scrollController = ScrollController();
  final List<PlatformFile> _selectedImages = [];
  bool _sending = false;
  bool _pickingImages = false;
  int _lastMessageCount = -1;

  static const _maxImageBytes = 8 * 1024 * 1024;
  static const _maxImagesPerMessage = 4;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      widget.viewModel.loadMessages(widget.conversation.id);
    });
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: widget.viewModel,
        builder: (context, _) {
          final messages = widget.viewModel.activeMessages;
          if (messages.length != _lastMessageCount) {
            _lastMessageCount = messages.length;
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) _scrollToLatest();
            });
          }
          return ColoredBox(
            color: Theme.of(context).colorScheme.surface,
            child: SafeArea(
              top: false,
              child: Column(
                children: [
                  if (widget.showHeader) _sheetHeader(context),
                  Expanded(
                    child: widget.viewModel.messagesLoading
                        ? const Center(child: CircularProgressIndicator())
                        : messages.isEmpty
                            ? Center(
                                child: Padding(
                                  padding: const EdgeInsets.all(28),
                                  child: Text(context.tr('inbox-no-messages'),
                                      textAlign: TextAlign.center,
                                      style: Theme.of(context)
                                          .textTheme
                                          .bodyMedium
                                          ?.copyWith(
                                            color: Theme.of(context)
                                                .colorScheme
                                                .onSurfaceVariant,
                                          )),
                                ),
                              )
                            : ListView.builder(
                                controller: _scrollController,
                                padding:
                                    const EdgeInsets.fromLTRB(14, 16, 14, 18),
                                itemCount: messages.length,
                                itemBuilder: (context, index) => _messageBubble(
                                    context, messages[index], index, messages),
                              ),
                  ),
                  _composer(context),
                ],
              ),
            ),
          );
        },
      );

  Widget _sheetHeader(BuildContext context) => Container(
        color: Theme.of(context).colorScheme.surface,
        padding: const EdgeInsets.fromLTRB(16, 8, 8, 10),
        child: Row(
          children: [
            CircleAvatar(
              radius: 21,
              backgroundColor: const Color(0xFFE4E6EB),
              child: Icon(Icons.business_rounded,
                  size: 18, color: Theme.of(context).colorScheme.primary),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.conversation.opportunityTitle ??
                        context.tr('inbox-conversation'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context)
                        .textTheme
                        .titleSmall
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                  Text(
                    context.tr('inbox-recruiter-subtitle'),
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                  ),
                ],
              ),
            ),
            IconButton(
              tooltip: context.tr('common-close'),
              onPressed: () => Navigator.pop(context),
              icon: const Icon(Icons.close_rounded),
            ),
          ],
        ),
      );

  Widget _messageBubble(BuildContext context, ConversationMessage message,
      int index, List<ConversationMessage> messages) {
    final isMine = message.senderId == widget.viewModel.sessionUserId;
    final attachments = message.attachments;
    final previous = index > 0 ? messages[index - 1] : null;
    final next = index + 1 < messages.length ? messages[index + 1] : null;
    final samePrevious = previous?.senderId == message.senderId;
    final sameNext = next?.senderId == message.senderId;
    final showReceipt = isMine &&
        index ==
            messages.lastIndexWhere(
                (item) => item.senderId == widget.viewModel.sessionUserId);
    final maxWidth =
        (MediaQuery.sizeOf(context).width * .78).clamp(160.0, 340.0).toDouble();
    final senderName = message.senderName.trim();
    final initial =
        senderName.isEmpty ? 'U' : senderName.substring(0, 1).toUpperCase();
    return Padding(
      padding: EdgeInsets.only(bottom: sameNext ? 3 : 10),
      child: Row(
        mainAxisAlignment:
            isMine ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!isMine) ...[
            if (!sameNext)
              CircleAvatar(
                radius: 14,
                backgroundColor: const Color(0xFFE4E6EB),
                child: Text(initial,
                    style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF606770))),
              )
            else
              const SizedBox(width: 28),
            const SizedBox(width: 7),
          ],
          Container(
            constraints: BoxConstraints(maxWidth: maxWidth),
            padding: EdgeInsets.all(attachments.isEmpty ? 11 : 5),
            decoration: BoxDecoration(
              color: isMine
                  ? Theme.of(context).colorScheme.primary
                  : Theme.of(context).colorScheme.surfaceContainerLow,
              borderRadius: BorderRadius.only(
                topLeft: Radius.circular(!isMine && samePrevious ? 7 : 19),
                topRight: Radius.circular(isMine && samePrevious ? 7 : 19),
                bottomLeft: Radius.circular(!isMine && sameNext ? 7 : 19),
                bottomRight: Radius.circular(isMine && sameNext ? 7 : 19),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                for (final attachment in attachments) ...[
                  GestureDetector(
                    onTap: () => _openImage(context, attachment.url),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(15),
                      child: ConstrainedBox(
                        constraints:
                            const BoxConstraints(maxWidth: 248, maxHeight: 260),
                        child: Image.network(
                          attachment.thumbnailUrl ?? attachment.url,
                          fit: BoxFit.contain,
                          loadingBuilder: (context, child, progress) =>
                              progress == null
                                  ? child
                                  : const SizedBox(
                                      width: 248,
                                      height: 188,
                                      child: Center(
                                          child: CircularProgressIndicator()),
                                    ),
                          errorBuilder: (context, error, stackTrace) =>
                              Container(
                            width: 248,
                            height: 100,
                            color: const Color(0xFFE1E6EF),
                            alignment: Alignment.center,
                            child: Icon(Icons.broken_image_outlined,
                                color: Theme.of(context)
                                    .colorScheme
                                    .onSurfaceVariant),
                          ),
                        ),
                      ),
                    ),
                  ),
                  if (message.body.isNotEmpty) const SizedBox(height: 6),
                ],
                if (message.body.isNotEmpty)
                  Padding(
                    padding: EdgeInsets.symmetric(
                        horizontal: attachments.isEmpty ? 0 : 7, vertical: 2),
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        message.body,
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                              color: isMine
                                  ? Colors.white
                                  : const Color(0xFF1C1E21),
                              height: 1.3,
                            ),
                      ),
                    ),
                  ),
                Padding(
                  padding: EdgeInsets.fromLTRB(attachments.isEmpty ? 0 : 7, 3,
                      attachments.isEmpty ? 0 : 7, 1),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        _formatMessageTime(message.createdAt),
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: isMine
                                  ? Colors.white.withValues(alpha: .76)
                                  : const Color(0xFF65676B),
                              fontSize: 10,
                            ),
                      ),
                      if (showReceipt) ...[
                        const SizedBox(width: 5),
                        Icon(
                          message.readAt != null
                              ? Icons.done_all_rounded
                              : Icons.check_rounded,
                          size: 14,
                          color: message.readAt != null
                              ? const Color(0xFFBFD8FF)
                              : Colors.white.withValues(alpha: .76),
                        ),
                        const SizedBox(width: 3),
                        Text(
                          context.tr(message.readAt != null
                              ? 'inbox-seen'
                              : 'inbox-sent'),
                          style:
                              Theme.of(context).textTheme.labelSmall?.copyWith(
                                    color: Colors.white.withValues(alpha: .76),
                                    fontSize: 10,
                                  ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _composer(BuildContext context) => Container(
        color: Theme.of(context).colorScheme.surface,
        padding: const EdgeInsets.fromLTRB(7, 9, 9, 8),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (_selectedImages.isNotEmpty)
              SizedBox(
                height: 80,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
                  itemCount: _selectedImages.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (context, index) {
                    final image = _selectedImages[index];
                    return Stack(
                      clipBehavior: Clip.none,
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: Image.memory(
                            image.bytes!,
                            width: 68,
                            height: 68,
                            fit: BoxFit.cover,
                          ),
                        ),
                        Positioned(
                          top: -5,
                          right: -5,
                          child: Material(
                            color: const Color(0xFF1F2937),
                            shape: const CircleBorder(),
                            child: InkWell(
                              customBorder: const CircleBorder(),
                              onTap: _sending
                                  ? null
                                  : () => setState(
                                      () => _selectedImages.removeAt(index)),
                              child: const SizedBox(
                                width: 23,
                                height: 23,
                                child: Icon(Icons.close_rounded,
                                    size: 15, color: Colors.white),
                              ),
                            ),
                          ),
                        ),
                      ],
                    );
                  },
                ),
              ),
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                IconButton(
                  tooltip: context.tr('inbox-attach-image'),
                  onPressed: _sending || _pickingImages ? null : _pickImages,
                  color: Theme.of(context).colorScheme.primary,
                  icon: const Icon(Icons.add_photo_alternate_outlined),
                ),
                Expanded(
                  child: TextField(
                    controller: _controller,
                    enabled: !_sending,
                    minLines: 1,
                    maxLines: 4,
                    textCapitalization: TextCapitalization.sentences,
                    decoration: InputDecoration(
                      hintText: context.tr('inbox-write-message'),
                      filled: true,
                      fillColor:
                          Theme.of(context).colorScheme.surfaceContainerLow,
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 11),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(23),
                        borderSide: BorderSide.none,
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(23),
                        borderSide: BorderSide.none,
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(23),
                        borderSide: BorderSide(
                          color: const Color(0xFF0866FF).withValues(alpha: .55),
                        ),
                      ),
                    ),
                    onChanged: (_) => setState(() {}),
                    onSubmitted: (_) => _send(),
                  ),
                ),
                const SizedBox(width: 7),
                SizedBox(
                  width: 48,
                  height: 48,
                  child: FilledButton(
                    onPressed: _sending ||
                            (_controller.text.trim().isEmpty &&
                                _selectedImages.isEmpty)
                        ? null
                        : _send,
                    style: FilledButton.styleFrom(
                      shape: const CircleBorder(),
                      padding: EdgeInsets.zero,
                    ),
                    child: _sending
                        ? const SizedBox(
                            width: 19,
                            height: 19,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Icon(Icons.send_rounded, size: 19),
                  ),
                ),
              ],
            ),
          ],
        ),
      );

  Future<void> _pickImages() async {
    if (_sending || _pickingImages) return;
    final available = _maxImagesPerMessage - _selectedImages.length;
    if (available <= 0) {
      await _showMessage(context.tr('inbox-image-limit'));
      return;
    }
    setState(() => _pickingImages = true);
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.image,
        allowMultiple: true,
        withData: true,
      );
      if (!mounted || result == null) return;
      final picked = result.files.take(available).toList();
      final valid = picked
          .where((file) =>
              file.bytes != null &&
              file.size > 0 &&
              file.size <= _maxImageBytes)
          .toList();
      final notices = <String>[
        if (valid.length != picked.length) context.tr('inbox-image-too-large'),
        if (result.files.length > available) context.tr('inbox-image-limit'),
      ];
      if (valid.isNotEmpty) setState(() => _selectedImages.addAll(valid));
      if (notices.isNotEmpty) await _showMessage(notices.join('\n'));
    } on PlatformException {
      if (mounted) await _showMessage(context.tr('inbox-image-picker-error'));
    } catch (_) {
      if (mounted) await _showMessage(context.tr('inbox-image-picker-error'));
    } finally {
      if (mounted) setState(() => _pickingImages = false);
    }
  }

  Future<void> _send() async {
    final text = _controller.text.trim();
    final images = List<PlatformFile>.of(_selectedImages);
    if (_sending || (text.isEmpty && images.isEmpty)) return;
    setState(() => _sending = true);
    try {
      final attachments = <MessageAttachment>[];
      for (final image in images) {
        final bytes = image.bytes;
        if (bytes == null) throw StateError('Image file is unavailable');
        attachments.add(await widget.viewModel.uploadConversationImage(
          widget.conversation.id,
          filename: image.name,
          bytes: bytes,
        ));
      }
      await widget.viewModel.sendMessage(
        widget.conversation.id,
        text,
        attachments: attachments,
      );
      if (!mounted) return;
      _controller.clear();
      setState(_selectedImages.clear);
      _scrollToLatest();
    } catch (_) {
      if (mounted) {
        await _showMessage(context
            .tr(images.isNotEmpty ? 'inbox-send-image-error' : 'common-error'));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _showMessage(String message) => showUefNoticeDialog(
        context,
        title: context.tr('common-error'),
        message: message,
        actionLabel: context.tr('common-close'),
        tone: UefNoticeTone.error,
      );

  void _scrollToLatest() {
    if (!_scrollController.hasClients) return;
    final duration = AppMotion.duration(context, 220);
    if (duration == Duration.zero) {
      _scrollController.jumpTo(_scrollController.position.maxScrollExtent);
    } else {
      _scrollController.animateTo(_scrollController.position.maxScrollExtent,
          duration: duration, curve: Curves.easeOutCubic);
    }
  }

  void _openImage(BuildContext context, String url) {
    showDialog<void>(
      context: context,
      barrierColor: Colors.black87,
      builder: (context) => Dialog.fullscreen(
        backgroundColor: Colors.black,
        child: Stack(
          children: [
            Center(
              child: InteractiveViewer(
                minScale: .8,
                maxScale: 4,
                child: Image.network(url, fit: BoxFit.contain),
              ),
            ),
            Positioned(
              top: MediaQuery.paddingOf(context).top + 4,
              right: 8,
              child: IconButton.filledTonal(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.close_rounded),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    widget.viewModel.closeConversation(widget.conversation.id, notify: false);
    _controller.dispose();
    _scrollController.dispose();
    super.dispose();
  }
}

String _formatMessageTime(DateTime value) {
  final local = value.toLocal();
  final hour = local.hour.toString().padLeft(2, '0');
  final minute = local.minute.toString().padLeft(2, '0');
  return '$hour:$minute';
}
