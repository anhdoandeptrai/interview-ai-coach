import { useTranslation } from '../../i18n';
import { useEffect, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import { Add as Plus, Close, FilterListOutlined, Search } from '@mui/icons-material';
import type { Opportunity, Organization, UpdateOpportunityInput } from '@interview/contracts';
import { api } from '../../infrastructure/apiClient';
import { OpportunityTable } from './Dashboard-OpportunityTable';
import { useWorkspaceRefreshListener, workspaceTokens } from '@interview/design-system';

const { primary, border, ink } = workspaceTokens;
type Page = 'dashboard' | 'opportunities' | 'talent' | 'inbox' | 'settings';
type FormState = { title: string; description: string; location: string; workplace: string; requiredSkills: string; preferredSkills: string; requiredWeight: string; preferredWeight: string; contextWeight: string; matchThreshold: string };
const emptyForm: FormState = { title: '', description: '', location: '', workplace: '', requiredSkills: '', preferredSkills: '', requiredWeight: '70', preferredWeight: '20', contextWeight: '10', matchThreshold: '60' };
const parseSkills = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean);
const validScoring = (form: FormState) => {
  const values = [form.requiredWeight, form.preferredWeight, form.contextWeight, form.matchThreshold].map(Number);
  return values.every((value) => Number.isInteger(value) && value >= 0 && value <= 100) && values[0]! + values[1]! + values[2]! === 100;
};

export function Opportunities({ token, onGo }: { token: string; onGo: (page: Page) => void }) {
  const { t } = useTranslation();

  const [rows, setRows] = useState<Opportunity[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    api.organizations(token)
      .then((items) => { if (active) setOrgs(items); })
      .catch((cause) => { if (active) setMessage(cause instanceof Error ? cause.message : t('recruiter-organizations-load-error')); });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      api.opportunities(token, search, status)
        .then((items) => { if (active) setRows(items); })
        .catch((cause) => { if (active) setMessage(cause instanceof Error ? cause.message : t('recruiter-jobs-load-error')); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [token, search, status]);

  function openCreate() { setSelected({} as Opportunity); setForm(emptyForm); setMessage(''); }
  function openEdit(row: Opportunity) {
    setSelected(row);
    setForm({
      title: row.title,
      description: row.description,
      location: row.location ?? '',
      workplace: row.workplace ?? '',
      requiredSkills: row.requiredSkills.join(', '),
      preferredSkills: row.preferredSkills.join(', '),
      requiredWeight: String(row.requiredWeight),
      preferredWeight: String(row.preferredWeight),
      contextWeight: String(row.contextWeight),
      matchThreshold: String(row.matchThreshold),
    });
    setMessage('');
  }

  async function reload() { setRows(await api.opportunities(token, search, status)); }
  const refreshFromServer = () => {
    void Promise.all([api.opportunities(token, search, status), api.organizations(token)])
      .then(([items, organizations]) => {
        setRows(items);
        setOrgs(organizations);
        setSelected((current) => current?.id ? items.find((item) => item.id === current.id) ?? current : current);
      })
      .catch((cause) => setMessage(cause instanceof Error ? cause.message : t('recruiter-jobs-load-error')));
  };
  useWorkspaceRefreshListener(refreshFromServer);
  async function create() {
    if (!form.title.trim() || form.description.trim().length < 10 || !orgs[0]) return;
    setBusy(true);
    try {
      await api.createOpportunity(token, {
        organizationId: orgs[0].id,
        title: form.title.trim(),
        description: form.description.trim(),
        location: form.location.trim() || undefined,
        workplace: form.workplace || undefined,
        requiredSkills: parseSkills(form.requiredSkills),
        preferredSkills: parseSkills(form.preferredSkills),
        requiredWeight: Number(form.requiredWeight),
        preferredWeight: Number(form.preferredWeight),
        contextWeight: Number(form.contextWeight),
        matchThreshold: Number(form.matchThreshold),
      });
      setSelected(null);
      setForm(emptyForm);
      await reload();
      setMessage(t('recruiter-draft-created'));
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : t('recruiter-job-create-error')); }
    finally { setBusy(false); }
  }
  async function update(input: UpdateOpportunityInput) {
    if (!selected?.id) return;
    setBusy(true);
    try { await api.updateOpportunity(token, selected.id, input); await reload(); setSelected(null); setMessage(t('recruiter-job-saved')); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : t('recruiter-job-update-error')); }
    finally { setBusy(false); }
  }
  async function mutate(action: () => Promise<unknown>) {
    setBusy(true);
    try { await action(); await reload(); setSelected(null); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : t('recruiter-status-update-error')); }
    finally { setBusy(false); }
  }

  return <Stack spacing={2.5}>
    <Stack direction={{ xs: 'column', xl: 'row' }} justifyContent="space-between" alignItems={{ xl: 'center' }} gap={1}>
      <Box><Typography variant="h4" fontWeight={850}>{t('web-ui-094')}</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>{t('recruiter-create-role-description')}</Typography></Box>
      <Button variant="contained" startIcon={<Plus />} onClick={openCreate} disabled={!orgs.length} sx={{ bgcolor: primary }}>{t('web-ui-150')}</Button>
    </Stack>
    {!orgs.length && <Alert severity="info" action={<Button color="inherit" size="small" onClick={() => onGo('settings')}>{t('web-ui-151')}</Button>}>
      {t('recruiter-company-setup-note')}
    </Alert>}
    {message && <Alert severity={message.startsWith(t('common-error-prefix')) || message.includes('Request failed') ? 'error' : 'info'}>{message}</Alert>}
    <Box sx={{ minWidth: 0 }}>
      <Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><CardContent sx={{ p: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', xl: 'minmax(200px, 1fr) minmax(220px, 1.2fr) minmax(140px, .7fr) auto' }, gap: 1.2, mb: 2, alignItems: 'center', minWidth: 0 }}>
          <TextField size="small" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('web-ui-153')} InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} sx={{ minWidth: 0, width: '100%' }} />
          <Select size="small" value={status} displayEmpty onChange={(event) => setStatus(event.target.value)} sx={{ minWidth: 0, width: '100%' }}>
            <MenuItem value="">{t('web-ui-071')}</MenuItem><MenuItem value="DRAFT">{t('web-ui-072')}</MenuItem><MenuItem value="PUBLISHED">{t('web-ui-073')}</MenuItem><MenuItem value="CLOSED">{t('web-ui-074')}</MenuItem>
          </Select>
          <Button variant="outlined" startIcon={<FilterListOutlined />} onClick={() => { setSearch(''); setStatus(''); }} sx={{ borderColor: border, color: ink, width: { xs: '100%', xl: 'auto' }, whiteSpace: 'nowrap' }}>{t('web-ui-062')}</Button>
        </Box>
        {loading ? <Typography color="text.secondary" sx={{ py: 3 }}>{t('web-ui-154')}</Typography> : <OpportunityTable rows={rows} onSelect={openEdit} />}
      </CardContent></Card>
      <Dialog open={Boolean(selected)} onClose={() => { if (!busy) setSelected(null); }} fullWidth maxWidth="md" scroll="paper" sx={{ '& .MuiDialog-paper': { borderRadius: { xs: 2, sm: 3 }, mx: { xs: 1, sm: 2 } } }}>
        <DialogTitle sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ minWidth: 0 }}>
            <Typography fontWeight={850} fontSize={18} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{selected?.id ? t('web-extra-ui-036') : t('web-extra-ui-037')}</Typography>
            <IconButton aria-label={t('web-ui-155')} onClick={() => setSelected(null)} disabled={busy} sx={{ flexShrink: 0 }}><Close /></IconButton>
          </Stack>
        </DialogTitle>
        {selected && <>
        <DialogContent dividers sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={1.6}>
          <TextField label={t('web-ui-156')} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
          <TextField label={t('web-ui-157')} multiline minRows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} helperText={t('web-ui-158')} required />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1 }}>
            <TextField label={t('web-ui-148')} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} fullWidth />
            <Select displayEmpty value={form.workplace} onChange={(event) => setForm({ ...form, workplace: event.target.value })} fullWidth>
              <MenuItem value=""><em>{t('web-ui-159')}</em></MenuItem><MenuItem value="Hybrid">{t('recruiter-workplace-hybrid')}</MenuItem><MenuItem value="Onsite">{t('web-ui-161')}</MenuItem><MenuItem value="Remote">{t('web-ui-162')}</MenuItem>
            </Select>
          </Box>
          <TextField label={t('web-ui-163')} value={form.requiredSkills} onChange={(event) => setForm({ ...form, requiredSkills: event.target.value })} helperText={t('web-ui-164')} />
          <TextField label={t('web-ui-165')} value={form.preferredSkills} onChange={(event) => setForm({ ...form, preferredSkills: event.target.value })} helperText={t('web-ui-166')} />
          <Typography fontWeight={800}>{t('recruiter-cv-match-criteria')}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.2 }}>
            <TextField type="number" label={t('recruiter-required-skill-weight')} value={form.requiredWeight} onChange={(event) => setForm({ ...form, requiredWeight: event.target.value })} inputProps={{ min: 0, max: 100, step: 1 }} />
            <TextField type="number" label={t('recruiter-preferred-skill-weight')} value={form.preferredWeight} onChange={(event) => setForm({ ...form, preferredWeight: event.target.value })} inputProps={{ min: 0, max: 100, step: 1 }} />
            <TextField type="number" label={t('recruiter-role-context-weight')} value={form.contextWeight} onChange={(event) => setForm({ ...form, contextWeight: event.target.value })} inputProps={{ min: 0, max: 100, step: 1 }} />
            <TextField type="number" label={t('recruiter-match-threshold')} value={form.matchThreshold} onChange={(event) => setForm({ ...form, matchThreshold: event.target.value })} inputProps={{ min: 0, max: 100, step: 1 }} />
          </Box>
          <Typography variant="caption" color={validScoring(form) ? 'text.secondary' : 'error'}>{t('recruiter-weights-total-helper')}</Typography>
          {selected.id && selected.organization.status !== 'VERIFIED' && <Alert severity="warning">{t('web-ui-173')} {selected.organization.status === 'SUSPENDED' ? t('web-ui-091') : t('web-ui-061')}{t('web-ui-174')}</Alert>}
        </Stack>
        </DialogContent>
        <DialogActions sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Box sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
            {selected?.id ? <>
              <Button variant="contained" disabled={busy || !validScoring(form) || selected.status === 'CLOSED' || form.title.trim().length < 2 || form.description.trim().length < 10} onClick={() => void update({ title: form.title.trim(), description: form.description.trim(), location: form.location.trim() || null, workplace: form.workplace || null, requiredSkills: parseSkills(form.requiredSkills), preferredSkills: parseSkills(form.preferredSkills), requiredWeight: Number(form.requiredWeight), preferredWeight: Number(form.preferredWeight), contextWeight: Number(form.contextWeight), matchThreshold: Number(form.matchThreshold) })} sx={{ gridColumn: '1 / -1', bgcolor: primary }}>{t('web-ui-175')}</Button>
              {selected.status === 'DRAFT' && <Button variant="outlined" disabled={busy || selected.organization.status !== 'VERIFIED'} onClick={() => void mutate(() => api.publish(token, selected.id))}>{t('web-ui-081')}</Button>}
              {selected.status !== 'CLOSED' && <Button variant="outlined" color="error" disabled={busy} onClick={() => void mutate(() => api.closeOpportunity(token, selected.id))}>{t('web-ui-176')}</Button>}
            </> : <Button variant="contained" onClick={() => void create()} disabled={busy || !validScoring(form) || !orgs.length || form.title.trim().length < 2 || form.description.trim().length < 10} sx={{ bgcolor: primary }}>{busy ? t('web-extra-ui-046') : t('web-extra-ui-038')}</Button>}
            <Button variant="outlined" disabled={busy} onClick={() => setSelected(null)}>{t('web-ui-087')}</Button>
          </Box>
        </DialogActions>
        </>}
      </Dialog>
    </Box>
  </Stack>;
}
