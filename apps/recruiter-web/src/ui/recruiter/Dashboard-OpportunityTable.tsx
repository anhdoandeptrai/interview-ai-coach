import { useTranslation } from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import { Avatar, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { Add as Plus, AssessmentOutlined, ChatBubbleOutlineOutlined, GroupOutlined, MoreHoriz, WorkOutlineOutlined } from '@mui/icons-material';
import type { Conversation, Opportunity, RecruiterApplication } from '@interview/contracts';
import { useWorkspaceRefreshListener, WorkspaceKpi, WorkspaceLoading, workspaceTokens } from '@interview/design-system';
import { api } from '../../infrastructure/apiClient';

const { primary, border, primaryTint, success, successSoft, warningSoft, tertiarySoft } = workspaceTokens;
type Page = 'dashboard' | 'opportunities' | 'talent' | 'inbox' | 'settings';

export function Dashboard({ token, userId, onGo }: { token: string; userId: string; onGo: (page: Page) => void }) {
  const { t } = useTranslation();

  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [applications, setApplications] = useState<RecruiterApplication[]>([]);
  const [selectedOpportunity, setSelectedOpportunity] = useState<Opportunity | null>(null);
  const [busy, setBusy] = useState(true);
  const load = useCallback(async () => {
    try {
      const [items, chats] = await Promise.all([api.opportunities(token), api.conversations(token)]);
      setOpps(items);
      setConversations(chats);
      const all = await Promise.all(items.map((item) => api.applications(token, item.id).catch(() => [])));
      setApplications(all.flat());
    } finally { setBusy(false); }
  }, [token]);
  useEffect(() => { void load(); }, [load]);
  useWorkspaceRefreshListener(load);
  if (busy) return <WorkspaceLoading />;
  const published = opps.filter((item) => item.status === 'PUBLISHED').length;
  const shortlisted = applications.filter((item) => item.status === 'SHORTLISTED').length;
  const invited = applications.filter((item) => item.status === 'SHORTLISTED' && item.practiceSummary.completedSessions > 0).length;
  const stages = [{ label: t('web-ui-077'), value: applications.length }, { label: t('recruiter-shortlisted'), value: shortlisted }, { label: t('web-ui-132'), value: invited }];
  return <Stack spacing={2.5}>
    <Stack direction={{ xs: 'column', lg: 'row' }} justifyContent="space-between" alignItems={{ lg: 'center' }} gap={1}>
      <Box sx={{ minWidth: 0 }}><Typography variant="h4" fontWeight={850}>{t('web-ui-133')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('web-ui-134')}</Typography></Box>
      <Button variant="contained" startIcon={<Plus />} onClick={() => onGo('opportunities')} sx={{ bgcolor: primary, alignSelf: { xs: 'stretch', lg: 'auto' } }}>{t('web-ui-135')}</Button>
    </Stack>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }, gap: 1.8, minWidth: 0 }}>
      <WorkspaceKpi icon={<WorkOutlineOutlined />} label={t('web-ui-136')} value={published} trend={t('recruiter-trend-live-data')} color={primaryTint} />
      <WorkspaceKpi icon={<GroupOutlined />} label={t('web-ui-077')} value={applications.length} trend={t('recruiter-trend-live-data')} color={tertiarySoft} />
      <WorkspaceKpi icon={<AssessmentOutlined />} label={t('recruiter-shortlisted')} value={shortlisted} trend={t('recruiter-trend-live-data')} color={successSoft} />
      <WorkspaceKpi icon={<ChatBubbleOutlineOutlined />} label={t('web-ui-137')} value={conversations.length} trend={t('recruiter-trend-live-data')} color={warningSoft} />
    </Box>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', xl: 'minmax(0, 1.35fr) minmax(320px, 1fr)' }, gap: 2, minWidth: 0 }}>
      <Card sx={{ border: '1px solid ' + border, boxShadow: 'none', minWidth: 0 }}><CardContent sx={{ p: 2.6 }}>
        <Typography fontWeight={850}>{t('recruiter-pipeline-performance')}</Typography><Typography variant="body2" color="text.secondary">{t('recruiter-status-counts')}</Typography>
        <Stack spacing={1.7} sx={{ mt: 3 }}>{stages.map((stage) => <Box key={stage.label}><Stack direction="row" justifyContent="space-between" mb={.6}><Typography variant="body2">{stage.label}</Typography><Typography fontWeight={800}>{stage.value}</Typography></Stack><Box sx={{ height: 13, borderRadius: 10, bgcolor: primaryTint }}><Box sx={{ width: (applications.length ? (stage.value / applications.length) * 100 : 0) + '%', height: '100%', borderRadius: 10, bgcolor: primary }} /></Box></Box>)}</Stack>
      </CardContent></Card>
      <Card sx={{ border: '1px solid ' + border, boxShadow: 'none', minWidth: 0 }}><CardContent sx={{ p: 2.6 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}><Box sx={{ minWidth: 0 }}><Typography fontWeight={850}>{t('web-ui-140')}</Typography><Typography variant="body2" color="text.secondary">{t('web-ui-141')}</Typography></Box><Button size="small" onClick={() => onGo('inbox')} sx={{ color: primary, flexShrink: 0 }}>{t('web-ui-142')}</Button></Stack>
        <Stack spacing={1.2} sx={{ mt: 2 }}>{conversations.slice(0, 4).map((conversation) => {
          const lastMessage = conversation.messages[conversation.messages.length - 1];
          const sentByMe = lastMessage?.senderId === userId;
          const preview = lastMessage ? `${sentByMe ? `${t('inbox-you-prefix')} ` : ''}${lastMessage.body}` : t('web-extra-ui-034');
          return <Paper key={conversation.id} variant="outlined" sx={{ p: 1.4 }}><Stack direction="row" spacing={1.1} alignItems="center"><Avatar sx={{ bgcolor: primaryTint, color: primary }}>{conversation.participants[0]?.user.displayName.slice(0, 1) ?? 'U'}</Avatar><Box sx={{ minWidth: 0, flex: 1 }}><Typography fontWeight={750} noWrap>{conversation.participants[0]?.user.displayName ?? t('recruiter-candidate')}</Typography><Stack direction="row" spacing={0.5} alignItems="center"><ChatBubbleOutlineOutlined aria-hidden sx={{ color: 'text.secondary', fontSize: 14, flexShrink: 0 }} /><Typography variant="caption" color="text.secondary" noWrap>{preview}</Typography></Stack></Box></Stack></Paper>;
        })}{!conversations.length && <Typography color="text.secondary">{t('web-ui-143')}</Typography>}</Stack>
      </CardContent></Card>
    </Box>
    <Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><CardContent sx={{ p: 2.6 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}><Box><Typography fontWeight={850}>{t('web-ui-144')}</Typography><Typography variant="body2" color="text.secondary">{t('web-ui-145')}</Typography></Box><Button size="small" onClick={() => onGo('opportunities')} sx={{ color: primary }}>{t('web-ui-146')}</Button></Stack>
      <OpportunityTable rows={opps.slice(0, 5)} onSelect={setSelectedOpportunity} />
    </CardContent></Card>
    <Dialog open={Boolean(selectedOpportunity)} onClose={() => setSelectedOpportunity(null)} fullWidth maxWidth="sm" scroll="paper" sx={{ '& .MuiDialog-paper': { borderRadius: { xs: 2, sm: 3 }, mx: { xs: 1, sm: 2 } } }}>
      <DialogTitle>{selectedOpportunity?.title}</DialogTitle>
      {selectedOpportunity && <>
        <DialogContent dividers>
          <Stack spacing={1.5} sx={{ minWidth: 0 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
              <Typography variant="body2" color="text.secondary">{selectedOpportunity.organization.name} · {selectedOpportunity.location ?? t('web-extra-ui-035')}</Typography>
              <Chip size="small" label={selectedOpportunity.status === 'PUBLISHED' ? t('web-ui-073') : selectedOpportunity.status === 'CLOSED' ? t('web-ui-074') : t('web-ui-072')} color={selectedOpportunity.status === 'PUBLISHED' ? 'success' : selectedOpportunity.status === 'CLOSED' ? 'default' : 'warning'} />
            </Stack>
            <Typography fontWeight={750}>{t('web-ui-157')}</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{selectedOpportunity.description}</Typography>
            <Typography variant="body2"><strong>{t('web-ui-083')}:</strong> {selectedOpportunity.requiredSkills.join(', ') || t('web-extra-ui-010')}</Typography>
            <Typography variant="body2"><strong>{t('web-ui-084')}:</strong> {selectedOpportunity.preferredSkills.join(', ') || t('web-extra-ui-010')}</Typography>
            <Typography variant="body2"><strong>{t('recruiter-cv-match-criteria')}:</strong> {selectedOpportunity.requiredWeight}% · {selectedOpportunity.preferredWeight}% · {selectedOpportunity.contextWeight}%</Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setSelectedOpportunity(null)}>{t('web-ui-087')}</Button>
          <Button variant="contained" onClick={() => { setSelectedOpportunity(null); onGo('opportunities'); }} sx={{ bgcolor: primary }}>{t('web-ui-146')}</Button>
        </DialogActions>
      </>}
    </Dialog>
  </Stack>;
}

export function OpportunityTable({ rows, onSelect }: { rows: Opportunity[]; onSelect?: (row: Opportunity) => void }) {
  const { t } = useTranslation();

  if (!rows.length) return <Typography color="text.secondary" sx={{ py: 3 }}>{t('web-ui-147')}</Typography>;
  return <Table size="small"><TableHead><TableRow><TableCell>{t('web-ui-075')}</TableCell><TableCell>{t('web-ui-076')}</TableCell><TableCell>{t('web-ui-148')}</TableCell><TableCell>{t('web-ui-078')}</TableCell><TableCell align="right">{t('web-ui-079')}</TableCell></TableRow></TableHead><TableBody>{rows.map((row) => <TableRow key={row.id} hover onClick={() => onSelect?.(row)} sx={{ cursor: onSelect ? 'pointer' : undefined }}><TableCell><Typography fontWeight={750}>{row.title}</Typography><Typography variant="caption" color="text.secondary">{row.requiredSkills.slice(0, 3).join(' · ')}</Typography></TableCell><TableCell>{row.organization.name}</TableCell><TableCell>{row.location ?? t('web-extra-ui-035')}</TableCell><TableCell><Chip size="small" label={row.status === 'PUBLISHED' ? t('web-ui-073') : row.status === 'CLOSED' ? t('web-ui-074') : t('web-ui-072')} color={row.status === 'PUBLISHED' ? 'success' : row.status === 'CLOSED' ? 'default' : 'warning'} sx={{ fontWeight: 700, ...(row.status === 'PUBLISHED' ? { bgcolor: successSoft, color: success, '& .MuiChip-label': { color: success } } : row.status === 'DRAFT' ? { bgcolor: warningSoft } : {}) }} /></TableCell><TableCell align="right"><MoreHoriz /></TableCell></TableRow>)}</TableBody></Table>;
}
