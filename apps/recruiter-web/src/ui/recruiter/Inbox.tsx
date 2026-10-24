import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, Box, Button, Card, CircularProgress, Divider, IconButton, InputAdornment, Paper, Stack, TextField, Typography } from '@mui/material';
import { AddPhotoAlternate, ArrowBack, Close, Search, Send } from '@mui/icons-material';
import type { Conversation, Message, MessageAttachment } from '@interview/contracts';
import { useWorkspaceRefreshListener, WorkspaceLoading } from '@interview/design-system';
import { useTranslation } from '../../i18n';
import { api } from '../../infrastructure/apiClient';

const inboxColors = {
  canvas: '#FFFFFF',
  panel: '#FFFFFF',
  panelRaised: '#F0F2F5',
  border: '#DCE3ED',
  text: '#172033',
  muted: '#65748B',
  outgoing: '#0866FF',
  selected: '#EAF2FF',
  avatar: '#E5EDF8',
  avatarText: '#31527A',
};
const maxChatImages = 4;
const maxChatImageBytes = 8 * 1024 * 1024;
type SelectedImage = { file: File; previewUrl: string };

type Props = { token: string; userId: string; initialConversationId?: string | null };

export function Inbox({ token, userId, initialConversationId }: Props) {
  const { t, locale } = useTranslation();
  const isVietnamese = locale.toLowerCase().startsWith('vi');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState('');
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initialConversationRef = useRef(initialConversationId);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const selectedImagesRef = useRef<SelectedImage[]>([]);
  const messageScrollerRef = useRef<HTMLDivElement | null>(null);
  const isNearLatestMessageRef = useRef(true);
  const forceScrollToLatestRef = useRef(false);

  useEffect(() => { selectedImagesRef.current = selectedImages; }, [selectedImages]);
  useEffect(() => () => {
    for (const image of selectedImagesRef.current) URL.revokeObjectURL(image.previewUrl);
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      setError(null);
      const items = await api.conversations(token);
      setConversations(items);
      setSelected(current => {
        const requested = initialConversationRef.current
          ? items.find(item => item.id === initialConversationRef.current)
          : undefined;
        if (requested) {
          initialConversationRef.current = null;
          return requested;
        }
        return current && items.some(item => item.id === current.id)
          ? items.find(item => item.id === current.id) ?? current
          : null;
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('common-something-went-wrong'));
    } finally {
      setLoading(false);
    }
  }, [t, token]);

  useEffect(() => { void loadConversations(); }, [loadConversations]);
  useEffect(() => {
    if (!initialConversationId) return;
    initialConversationRef.current = initialConversationId;
    const existing = conversations.find((item) => item.id === initialConversationId);
    if (existing) setSelected(existing);
    else void loadConversations();
  }, [conversations, initialConversationId, loadConversations]);

  const selectedId = selected?.id;
  const canMarkSelectedRead = () => document.visibilityState === 'visible' && document.hasFocus();
  const refreshSelectedMessages = useCallback(async () => {
    if (!selectedId) return;
    try {
      const items = await api.messages(token, selectedId);
      setMessages(items);
      const hasUnreadIncoming = items.some((message) => message.senderId !== userId && !message.readAt);
      if (hasUnreadIncoming && canMarkSelectedRead()) {
        void api.markConversationRead(token, selectedId).catch(() => undefined);
      }
    } catch { /* Keep the last successful messages while the connection recovers. */ }
  }, [selectedId, token, userId]);

  useWorkspaceRefreshListener(() => {
    void loadConversations();
    void refreshSelectedMessages();
  });

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      setMessagesLoading(false);
      forceScrollToLatestRef.current = false;
      return;
    }
    forceScrollToLatestRef.current = true;
    let cancelled = false;
    setMessagesLoading(true);
    api.messages(token, selectedId)
      .then(items => {
        if (cancelled) return;
        setMessages(items);
        const hasUnreadIncoming = items.some((message) => message.senderId !== userId && !message.readAt);
        if (hasUnreadIncoming && canMarkSelectedRead()) {
          void api.markConversationRead(token, selectedId).catch(() => undefined);
        }
      })
      .catch(cause => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : t('common-something-went-wrong'));
      })
      .finally(() => { if (!cancelled) setMessagesLoading(false); });
    return () => { cancelled = true; };
  }, [selectedId, t, token, userId]);

  useEffect(() => {
    if (!selectedId || messagesLoading) return;
    const shouldScroll = forceScrollToLatestRef.current || isNearLatestMessageRef.current;
    if (!shouldScroll) return;
    const frame = window.requestAnimationFrame(() => {
      const scroller = messageScrollerRef.current;
      if (!scroller) return;
      scroller.scrollTo({
        top: scroller.scrollHeight,
        behavior: forceScrollToLatestRef.current ? 'auto' : 'smooth',
      });
      isNearLatestMessageRef.current = true;
      forceScrollToLatestRef.current = false;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, messagesLoading, selectedId]);

  useEffect(() => {
    if (!selectedId) return undefined;
    const markReadWhenVisible = () => {
      if (canMarkSelectedRead()) void refreshSelectedMessages();
    };
    document.addEventListener('visibilitychange', markReadWhenVisible);
    window.addEventListener('focus', markReadWhenVisible);
    return () => {
      document.removeEventListener('visibilitychange', markReadWhenVisible);
      window.removeEventListener('focus', markReadWhenVisible);
    };
  }, [refreshSelectedMessages, selectedId]);

  const visibleConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter(item => {
      const participant = item.participants.find(entry => entry.userId !== userId) ?? item.participants[0];
      const preview = item.messages[item.messages.length - 1];
      return [participant?.user.displayName, item.application?.opportunity.title, preview?.body]
        .filter(Boolean).join(' ').toLowerCase().includes(query);
    });
  }, [conversations, search, userId]);

  async function send() {
    if (!selected || (!body.trim() && selectedImages.length === 0) || sending) return;
    setSending(true);
    try {
      const attachments: MessageAttachment[] = [];
      for (const image of selectedImages) {
        attachments.push(await api.uploadConversationImage(token, selected.id, image.file));
      }
      const message = await api.sendMessage(token, selected.id, body.trim(), attachments);
      forceScrollToLatestRef.current = true;
      setMessages(current => [...current, message]);
      setBody('');
      clearSelectedImages();
      await loadConversations();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('common-something-went-wrong'));
    } finally {
      setSending(false);
    }
  }

  function clearSelectedImages() {
    for (const image of selectedImagesRef.current) URL.revokeObjectURL(image.previewUrl);
    selectedImagesRef.current = [];
    setSelectedImages([]);
  }

  function addSelectedImages(files: FileList | null) {
    if (!files?.length) return;
    const candidates = Array.from(files);
    const remaining = maxChatImages - selectedImages.length;
    const accepted: SelectedImage[] = [];
    let unsupported = false;
    let tooLarge = false;
    let overLimit = candidates.length > remaining;
    for (const file of candidates.slice(0, Math.max(0, remaining))) {
      const supportedType = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)
        || (!file.type && /\.(jpe?g|png|webp|gif)$/iu.test(file.name));
      if (!supportedType) { unsupported = true; continue; }
      if (file.size === 0 || file.size > maxChatImageBytes) { tooLarge = true; continue; }
      accepted.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    if (accepted.length) setSelectedImages(current => [...current, ...accepted]);
    if (overLimit || tooLarge || unsupported) {
      setError(isVietnamese
        ? 'Mỗi tin nhắn gửi tối đa 4 ảnh JPEG, PNG, WebP hoặc GIF, tối đa 8 MB mỗi ảnh.'
        : 'A message can include up to 4 JPEG, PNG, WebP, or GIF images, up to 8 MB each.');
    } else {
      setError(null);
    }
  }

  if (loading) return <WorkspaceLoading />;
  const selectedParticipant = selected?.participants.find(entry => entry.userId !== userId) ?? selected?.participants[0];
  const latestOutgoing = [...messages].reverse().find(message => message.senderId === userId);

  return <Stack spacing={2.2} sx={{ minWidth: 0 }}>
    <Box>
      <Typography variant="h4" fontWeight={850}>{t('nav-inbox')}</Typography>
      <Typography color="text.secondary" sx={{ mt: .6 }}>{t('inbox-dock-hint')}</Typography>
    </Box>
    {error && <Typography color="error">{error}</Typography>}
    {!conversations.length
      ? <Card sx={{ border: '1px solid #D7DFEA', boxShadow: 'none', p: 5, textAlign: 'center' }}>
          <Typography variant="h6" fontWeight={800}>{t('inbox-empty-title')}</Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>{t('inbox-empty-message')}</Typography>
        </Card>
      : <Card sx={{
          minWidth: 0,
          minHeight: { xs: 540, md: 620 },
          height: { xs: 'min(74dvh, 760px)', md: 'min(76vh, 850px)' },
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            md: 'minmax(260px, 300px) minmax(0, 1fr)',
            xl: 'minmax(270px, 310px) minmax(0, 1fr)',
          },
          gridTemplateRows: 'minmax(0, 1fr)',
          overflow: 'hidden',
          bgcolor: inboxColors.canvas,
          color: inboxColors.text,
          border: '1px solid ' + inboxColors.border,
          borderRadius: 2.5,
          boxShadow: '0 10px 30px rgba(15, 23, 42, .10)',
        }}>
          <Box sx={{
            minWidth: 0, minHeight: 0, display: { xs: selected ? 'none' : 'flex', md: 'flex' },
            flexDirection: 'column', overflow: 'hidden', bgcolor: inboxColors.panel,
            borderRight: { md: '1px solid ' + inboxColors.border },
          }}>
            <Box sx={{ px: 2, pt: 2, pb: 1.4 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.6 }}>
                <Typography variant="h6" fontWeight={800} sx={{ color: inboxColors.text }}>
                  {isVietnamese ? 'Tin nhắn' : 'Messages'}
                </Typography>
              </Stack>
              <TextField
                fullWidth size="small" value={search} onChange={event => setSearch(event.target.value)}
                placeholder={t('inbox-search')}
                inputProps={{ 'aria-label': t('inbox-search') }}
                InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
                sx={{
                  '& .MuiOutlinedInput-root': { color: inboxColors.text, bgcolor: inboxColors.panelRaised, borderRadius: 5, '& fieldset': { borderColor: 'transparent' }, '&:hover fieldset': { borderColor: inboxColors.border }, '&.Mui-focused fieldset': { borderColor: '#0866FF' } },
                  '& .MuiInputAdornment-root, & input::placeholder': { color: inboxColors.muted, opacity: 1 },
                }}
              />
            </Box>
            <Divider sx={{ borderColor: inboxColors.border }} />
            <Box sx={{ minWidth: 0, minHeight: 0, flex: 1, overflowY: 'auto', overflowX: 'hidden', py: .7 }}>
              {visibleConversations.map(item => {
                const preview = item.messages[item.messages.length - 1];
                const participant = item.participants.find(entry => entry.userId !== userId) ?? item.participants[0];
                const previewText = preview?.body || (preview?.attachments?.length ? t('inbox-image') : t('inbox-start-conversation'));
                const unread = !!preview && preview.senderId !== userId && !preview.readAt;
                const selectedItem = selected?.id === item.id;
                return <Button key={item.id} fullWidth onClick={() => { setSelected(item); setError(null); }}
                  sx={{
                    minWidth: 0, maxWidth: '100%', textAlign: 'left', justifyContent: 'flex-start',
                    px: 1.25, py: 1.35, borderRadius: 1.5, mx: 'auto', width: 'calc(100% - 12px)',
                    color: inboxColors.text, bgcolor: selectedItem ? inboxColors.selected : 'transparent',
                    '&:hover': { bgcolor: selectedItem ? inboxColors.selected : inboxColors.panelRaised },
                    transition: 'background-color 180ms ease',
                  }}>
                  <Avatar sx={{ width: 44, height: 44, mr: 1.25, bgcolor: inboxColors.avatar, color: inboxColors.avatarText, flexShrink: 0, fontWeight: 700 }}>
                    {(participant?.user.displayName ?? 'U').trim().slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" justifyContent="space-between" gap={1} sx={{ minWidth: 0, alignItems: 'center' }}>
                      <Typography fontWeight={unread ? 800 : 650} noWrap sx={{ minWidth: 0, flex: 1, display: 'block', color: inboxColors.text }}>
                        {participant?.user.displayName ?? t('inbox-conversation')}
                      </Typography>
                      {preview && <Typography variant="caption" sx={{ flexShrink: 0, color: inboxColors.muted, fontSize: 11 }}>{formatTime(preview.createdAt, locale)}</Typography>}
                    </Stack>
                    <Stack direction="row" alignItems="center" gap={.8} sx={{ minWidth: 0, mt: .2 }}>
                      <Typography variant="body2" noWrap sx={{ minWidth: 0, flex: 1, color: unread ? inboxColors.text : inboxColors.muted, fontWeight: unread ? 650 : 400, fontSize: 13 }}>
                        {preview?.senderId === userId ? `${t('inbox-you-prefix')} ` : ''}{previewText}
                      </Typography>
                      {unread && <Box sx={{ width: 9, height: 9, bgcolor: '#0866FF', borderRadius: '50%', flexShrink: 0 }} />}
                    </Stack>
                  </Box>
                </Button>;
              })}
              {!visibleConversations.length && <Typography variant="body2" sx={{ p: 2, color: inboxColors.muted }}>{t('inbox-search-empty-message')}</Typography>}
            </Box>
          </Box>

          <Box sx={{
            display: { xs: selected ? 'flex' : 'none', md: 'flex' }, flexDirection: 'column',
            minWidth: 0, minHeight: 0, overflow: 'hidden', bgcolor: inboxColors.canvas, position: 'relative',
          }}
            onDragEnter={event => {
              if (!selected || !Array.from(event.dataTransfer.types).includes('Files')) return;
              event.preventDefault();
              setIsDragOver(true);
            }}
            onDragOver={event => {
              if (!selected || !Array.from(event.dataTransfer.types).includes('Files')) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = 'copy';
              setIsDragOver(true);
            }}
            onDragLeave={event => {
              if (!Array.from(event.dataTransfer.types).includes('Files')) return;
              const nextTarget = event.relatedTarget;
              if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
                setIsDragOver(false);
              }
            }}
            onDrop={event => {
              if (!Array.from(event.dataTransfer.types).includes('Files')) return;
              event.preventDefault();
              setIsDragOver(false);
              addSelectedImages(event.dataTransfer.files);
            }}>
            {selected ? <>
              <Stack direction="row" spacing={1.2} alignItems="center" sx={{ px: { xs: 1.2, md: 2 }, py: 1.25, minWidth: 0, borderBottom: '1px solid ' + inboxColors.border, bgcolor: inboxColors.panel }}>
                <IconButton aria-label={isVietnamese ? 'Quay lại danh sách tin nhắn' : 'Back to conversations'} onClick={() => setSelected(null)} sx={{ display: { xs: 'inline-flex', md: 'none' }, color: inboxColors.text }}>
                  <ArrowBack />
                </IconButton>
                <Avatar sx={{ width: 42, height: 42, bgcolor: inboxColors.avatar, color: inboxColors.avatarText, fontWeight: 700 }}>
                  {(selectedParticipant?.user.displayName ?? 'U').trim().slice(0, 1).toUpperCase()}
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography fontWeight={800} noWrap sx={{ color: inboxColors.text }}>
                    {selectedParticipant?.user.displayName ?? t('inbox-conversation')}
                  </Typography>
                  <Typography variant="caption" noWrap sx={{ display: 'block', color: inboxColors.muted }}>
                    {selected.application?.opportunity.title ?? t('inbox-conversation')}
                  </Typography>
                </Box>
              </Stack>
              <Box ref={messageScrollerRef}
                onScroll={(event) => {
                  const element = event.currentTarget;
                  isNearLatestMessageRef.current = element.scrollHeight - element.scrollTop - element.clientHeight <= 96;
                }}
                sx={{ flex: 1, minWidth: 0, minHeight: 0, px: { xs: 1.25, sm: 2.5 }, py: 2, overflowY: 'auto', overflowX: 'hidden', bgcolor: inboxColors.canvas }}>
                {messagesLoading
                  ? <Box sx={{ display: 'grid', placeItems: 'center', height: '100%' }}><CircularProgress size={28} sx={{ color: '#4599FF' }} /></Box>
                  : messages.length === 0
                    ? <Box sx={{ display: 'grid', placeItems: 'center', height: '100%', px: 2 }}><Typography color={inboxColors.muted} textAlign="center">{t('inbox-start-conversation')}</Typography></Box>
                    : messages.map((message, index) => {
                      const isMine = message.senderId === userId;
                      const previous = messages[index - 1];
                      const next = messages[index + 1];
                      const samePrevious = previous?.senderId === message.senderId;
                      const sameNext = next?.senderId === message.senderId;
                      const isLastIncomingGroup = !isMine && !sameNext;
                      const showReadStatus = isMine && message.id === latestOutgoing?.id;
                      return <Box key={message.id} sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: isMine ? 'flex-end' : 'flex-start', gap: .8, mb: sameNext ? .4 : 1.05 }}>
                        {!isMine && (isLastIncomingGroup
                          ? <Avatar sx={{ width: 28, height: 28, bgcolor: inboxColors.avatar, color: inboxColors.avatarText, fontSize: 12, fontWeight: 700, mb: .25 }}>{(message.sender.displayName || 'U').trim().slice(0, 1).toUpperCase()}</Avatar>
                          : <Box sx={{ width: 28, flexShrink: 0 }} />)}
                        <Paper elevation={0} sx={{
                          px: message.attachments?.length ? .6 : 1.5, py: message.attachments?.length ? .6 : 1.05,
                          width: 'fit-content', maxWidth: { xs: '84%', sm: 'min(76%, 650px)' }, minWidth: 0,
                          bgcolor: isMine ? inboxColors.outgoing : inboxColors.panelRaised, color: inboxColors.text,
                          borderRadius: isMine
                            ? `${samePrevious ? 7 : 18}px ${sameNext ? 7 : 18}px ${sameNext ? 7 : 18}px 18px`
                            : `${samePrevious ? 7 : 18}px 18px 18px ${sameNext ? 7 : 18}px`,
                        }}>
                          {(message.attachments ?? []).map((attachment, imageIndex) => <Box key={`${message.id}-image-${imageIndex}`} component="a" href={attachment.url} target="_blank" rel="noreferrer" sx={{ display: 'block', mb: message.body ? .7 : 0, lineHeight: 0 }}>
                            <Box component="img" src={attachment.thumbnailUrl ?? attachment.url} alt={t('inbox-image')} loading="lazy" sx={{ display: 'block', maxWidth: 'min(360px, 70vw)', maxHeight: 360, width: 'auto', height: 'auto', borderRadius: 1.5, objectFit: 'cover' }} />
                          </Box>)}
                          {message.body && <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', wordBreak: 'break-word', color: inboxColors.text, px: message.attachments?.length ? .8 : 0, lineHeight: 1.42 }}>{message.body}</Typography>}
                          <Stack direction="row" spacing={.65} justifyContent="flex-end" alignItems="center" sx={{ mt: message.body || message.attachments?.length ? .65 : 0, px: message.attachments?.length ? .8 : 0 }}>
                            <Typography variant="caption" sx={{ color: isMine ? 'rgba(255,255,255,.78)' : inboxColors.muted, fontSize: 10.5 }}>{formatTime(message.createdAt, locale)}</Typography>
                            {showReadStatus && <Typography variant="caption" sx={{ color: message.readAt ? '#8AB4F8' : 'rgba(255,255,255,.72)', fontSize: 10.5 }}>{message.readAt ? t('inbox-seen') : t('inbox-sent')}</Typography>}
                          </Stack>
                        </Paper>
                      </Box>;
                    })}
              </Box>
              <Stack component="form" onSubmit={event => { event.preventDefault(); void send(); }} spacing={1} sx={{ p: { xs: 1.1, sm: 1.5 }, minWidth: 0, borderTop: '1px solid ' + inboxColors.border, bgcolor: inboxColors.panel }}>
                <input
                  ref={fileInputRef}
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  aria-label={isVietnamese ? 'Chọn ảnh đính kèm' : 'Choose images to attach'}
                  onChange={event => {
                    addSelectedImages(event.currentTarget.files);
                    event.currentTarget.value = '';
                  }}
                />
                {selectedImages.length > 0 && <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0, overflowX: 'auto', pb: .3 }}>
                  {selectedImages.map((image, index) => <Box key={`${image.file.name}-${image.file.lastModified}-${index}`} sx={{ position: 'relative', width: 68, height: 68, flex: '0 0 auto' }}>
                    <Box component="img" src={image.previewUrl} alt={image.file.name} sx={{ width: 68, height: 68, objectFit: 'cover', borderRadius: 1.5, border: '1px solid ' + inboxColors.border }} />
                    <IconButton
                      size="small"
                      aria-label={isVietnamese ? 'Bỏ ảnh đã chọn' : 'Remove selected image'}
                      onClick={() => {
                        URL.revokeObjectURL(image.previewUrl);
                        setSelectedImages(current => current.filter((_, itemIndex) => itemIndex !== index));
                      }}
                      sx={{ position: 'absolute', top: 2, right: 2, width: 22, height: 22, bgcolor: 'rgba(255,255,255,.95)', color: '#172033', '&:hover': { bgcolor: '#fff' } }}
                    ><Close sx={{ fontSize: 15 }} /></IconButton>
                  </Box>)}
                  <Typography variant="caption" sx={{ color: inboxColors.muted, whiteSpace: 'nowrap' }}>{selectedImages.length}/{maxChatImages}</Typography>
                </Stack>}
                <Stack direction="row" spacing={1} alignItems="flex-end" sx={{ minWidth: 0 }}>
                  <IconButton
                    aria-label={isVietnamese ? 'Đính kèm ảnh' : 'Attach image'}
                    title={isVietnamese ? 'Đính kèm ảnh' : 'Attach image'}
                    disabled={sending || selectedImages.length >= maxChatImages}
                    onClick={() => fileInputRef.current?.click()}
                    sx={{ width: 44, height: 44, flexShrink: 0, color: '#0866FF', '&:hover': { bgcolor: '#EAF2FF' } }}
                  ><AddPhotoAlternate /></IconButton>
                  <TextField
                    fullWidth size="small" multiline maxRows={4} value={body} onChange={event => setBody(event.target.value)}
                    onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }}
                    placeholder={t('inbox-write-message')} inputProps={{ 'aria-label': t('inbox-write-message') }}
                    sx={{ minWidth: 0, '& .MuiOutlinedInput-root': { color: inboxColors.text, bgcolor: inboxColors.panelRaised, borderRadius: 5, '& fieldset': { borderColor: 'transparent' }, '&:hover fieldset': { borderColor: inboxColors.border }, '&.Mui-focused fieldset': { borderColor: '#0866FF' } }, '& textarea::placeholder': { color: inboxColors.muted, opacity: 1 } }}
                  />
                  <IconButton aria-label={isVietnamese ? 'Gửi tin nhắn' : 'Send message'} disabled={sending || (!body.trim() && selectedImages.length === 0)} type="submit" sx={{ width: 44, height: 44, flexShrink: 0, bgcolor: inboxColors.outgoing, color: '#fff', '&:hover': { bgcolor: '#1877F2' }, '&.Mui-disabled': { color: '#8A8D91', bgcolor: inboxColors.panelRaised } }}>
                    {sending ? <CircularProgress size={18} color="inherit" /> : <Send fontSize="small" />}
                  </IconButton>
                </Stack>
                <Typography variant="caption" sx={{ pl: { xs: 0, sm: 6.5 }, color: inboxColors.muted, lineHeight: 1.35 }}>
                  {isVietnamese
                    ? 'JPEG, PNG, WebP hoặc GIF · tối đa 8 MB/ảnh · có thể kéo ảnh vào khung chat'
                    : 'JPEG, PNG, WebP, or GIF · up to 8 MB each · you can drop images into the chat'}
                </Typography>
              </Stack>
            </> : <Box sx={{ display: { xs: 'none', md: 'grid' }, placeItems: 'center', flex: 1, minWidth: 0, p: 3, textAlign: 'center' }}>
              <Stack alignItems="center" spacing={1.2}>
                <Avatar sx={{ width: 62, height: 62, bgcolor: inboxColors.panelRaised, color: inboxColors.muted }}><Send /></Avatar>
                <Typography color={inboxColors.text} fontWeight={700}>{t('inbox-select-conversation')}</Typography>
              </Stack>
            </Box>}
            {selected && isDragOver && <Box aria-live="polite" sx={{
              position: 'absolute', inset: 12, zIndex: 2, pointerEvents: 'none',
              display: 'grid', placeItems: 'center', borderRadius: 2,
              border: '2px dashed #0866FF', bgcolor: 'rgba(234, 242, 255, .94)',
            }}>
              <Typography fontWeight={750} color="#174EA6" textAlign="center" sx={{ px: 2 }}>
                {isVietnamese ? 'Thả ảnh vào đây để đính kèm' : 'Drop images here to attach'}
              </Typography>
            </Box>}
          </Box>

        </Card>}
  </Stack>;
}

function formatTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}
