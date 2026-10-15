import { useCallback, useEffect, useMemo, useState } from 'react';
import { Avatar, Box, Button, Card, CircularProgress, Divider, IconButton, InputAdornment, Paper, Stack, TextField, Typography } from '@mui/material';
import { Search, Send } from '@mui/icons-material';
import type { Conversation, Message } from '@interview/contracts';
import { WorkspaceLoading, workspaceTokens } from '@interview/design-system';
import { useTranslation } from '../../i18n';
import { api } from '../../infrastructure/apiClient';

const { primary, border, ink } = workspaceTokens;

type Props = { token: string; userId: string };

export function Inbox({ token, userId }: Props) {
  const { t } = useTranslation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      setError(null);
      const items = await api.conversations(token);
      setConversations(items);
      setSelected(current => current && items.some(item => item.id === current.id)
        ? items.find(item => item.id === current.id) ?? current
        : items[0] ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('common-something-went-wrong'));
    } finally {
      setLoading(false);
    }
  }, [t, token]);

  useEffect(() => { void loadConversations(); }, [loadConversations]);

  useEffect(() => {
    const handleRealtime = (event: Event) => {
      const detail = (event as CustomEvent<{ type?: string; data?: unknown }>).detail;
      if (!detail || !['message.created', 'conversation.created', 'conversation.read'].includes(detail.type ?? '')) return;
      void loadConversations();
      const payload = detail.data as { conversationId?: string } | undefined;
      if (selected && payload?.conversationId === selected.id) {
        void api.messages(token, selected.id).then(setMessages).catch(() => undefined);
      }
    };
    window.addEventListener('interview:realtime', handleRealtime);
    return () => window.removeEventListener('interview:realtime', handleRealtime);
  }, [loadConversations, selected, token]);

  useEffect(() => {
    if (!selected) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setMessagesLoading(true);
    api.messages(token, selected.id)
      .then(async items => {
        if (cancelled) return;
        setMessages(items);
        await api.markConversationRead(token, selected.id);
      })
      .catch(cause => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : t('common-something-went-wrong'));
      })
      .finally(() => { if (!cancelled) setMessagesLoading(false); });
    return () => { cancelled = true; };
  }, [selected, t, token]);

  const visibleConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter(item => {
      const participant = item.participants.find(entry => entry.userId !== userId) ?? item.participants[0];
      const preview = item.messages[item.messages.length - 1];
      return [
        participant?.user.displayName,
        item.application?.opportunity.title,
        preview?.body,
      ].filter(Boolean).join(' ').toLowerCase().includes(query);
    });
  }, [conversations, search, userId]);

  async function send() {
    if (!selected || !body.trim() || sending) return;
    setSending(true);
    try {
      const message = await api.sendMessage(token, selected.id, body.trim());
      setMessages(current => [...current, message]);
      setBody('');
      await loadConversations();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('common-something-went-wrong'));
    } finally {
      setSending(false);
    }
  }

  if (loading) return <WorkspaceLoading />;

  return <Stack spacing={2.5}>
    <Box>
      <Typography variant="h4" fontWeight={850}>{t('nav-inbox')}</Typography>
      <Typography color="text.secondary" sx={{ mt: .6 }}>{t('inbox-dock-hint')}</Typography>
    </Box>
    {error && <Typography color="error">{error}</Typography>}
    {!conversations.length
      ? <Card sx={{ border: '1px solid ' + border, boxShadow: 'none', p: 5, textAlign: 'center' }}>
          <Typography variant="h6" fontWeight={800}>{t('inbox-empty-title')}</Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>{t('inbox-empty-message')}</Typography>
        </Card>
      : <Card sx={{ border: '1px solid ' + border, boxShadow: 'none', minHeight: 610, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '320px 1fr' }, overflow: 'hidden' }}>
          <Box sx={{ borderRight: { md: '1px solid ' + border }, borderBottom: { xs: '1px solid ' + border, md: 'none' } }}>
            <Box sx={{ p: 2 }}>
              <TextField fullWidth size="small" value={search} onChange={event => setSearch(event.target.value)} placeholder={t('inbox-search')} InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} />
            </Box>
            <Divider />
            {visibleConversations.map(item => {
              const preview = item.messages[item.messages.length - 1];
              const participant = item.participants.find(entry => entry.userId !== userId) ?? item.participants[0];
              return <Button key={item.id} fullWidth onClick={() => setSelected(item)} sx={{ textAlign: 'left', justifyContent: 'flex-start', p: 1.8, borderRadius: 0, bgcolor: selected?.id === item.id ? '#EFF6FF' : 'transparent', color: ink }}>
                <Avatar sx={{ mr: 1.2, bgcolor: '#BFDBFE', color: primary }}>{participant?.user.displayName.slice(0, 1) ?? 'U'}</Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack direction="row" justifyContent="space-between" gap={1}>
                    <Typography fontWeight={750} noWrap>{participant?.user.displayName ?? t('inbox-conversation')}</Typography>
                    {preview && <Typography variant="caption" color="text.secondary">{formatTime(preview.createdAt)}</Typography>}
                  </Stack>
                  <Typography variant="caption" color="text.secondary" noWrap>{preview?.body ?? t('inbox-start-conversation')}</Typography>
                </Box>
              </Button>;
            })}
            {!visibleConversations.length && <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>{t('inbox-empty-message')}</Typography>}
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 610 }}>
            {selected ? <>
              <Box sx={{ p: 2, borderBottom: '1px solid ' + border }}>
                <Typography fontWeight={850}>{(selected.participants.find(entry => entry.userId !== userId) ?? selected.participants[0])?.user.displayName ?? t('inbox-conversation')}</Typography>
                <Typography variant="caption" color="text.secondary">{selected.application?.opportunity.title ?? t('inbox-conversation')}</Typography>
              </Box>
              <Box sx={{ flex: 1, p: 2.5, overflow: 'auto' }}>
                {messagesLoading ? <Box sx={{ display: 'grid', placeItems: 'center', height: '100%' }}><CircularProgress size={28} /></Box> : messages.map(message => {
                  const isMine = message.senderId === userId;
                  return <Box key={message.id} sx={{ display: 'flex', justifyContent: isMine ? 'flex-end' : 'flex-start', mb: 1.3 }}>
                    <Paper sx={{ p: 1.4, bgcolor: isMine ? '#EFF6FF' : '#F7F7FA', maxWidth: '72%', borderRadius: 2 }}>
                      <Typography variant="body2">{message.body}</Typography>
                      <Stack direction="row" spacing={.6} justifyContent="flex-end" alignItems="center" sx={{ mt: .7 }}>
                        <Typography variant="caption" color="text.secondary">{formatTime(message.createdAt)}</Typography>
                        {isMine && <Typography variant="caption" color={message.readAt ? primary : 'text.secondary'}>{message.readAt ? t('inbox-seen') : t('inbox-sent')}</Typography>}
                      </Stack>
                    </Paper>
                  </Box>;
                })}
              </Box>
              <Stack direction="row" spacing={1} sx={{ p: 2, borderTop: '1px solid ' + border }}>
                <TextField fullWidth size="small" value={body} onChange={event => setBody(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder={t('inbox-write-message')} />
                <IconButton disabled={sending || !body.trim()} onClick={() => void send()} sx={{ bgcolor: primary, color: '#fff', '&:hover': { bgcolor: '#1D4ED8' } }}><Send /></IconButton>
              </Stack>
            </> : <Box sx={{ display: 'grid', placeItems: 'center', flex: 1 }}><Typography color="text.secondary">{t('inbox-select-conversation')}</Typography></Box>}
          </Box>
        </Card>}
  </Stack>;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}
