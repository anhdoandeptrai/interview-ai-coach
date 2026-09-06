import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import type { PaletteMode } from '@mui/material/styles';
import App from './App';
import { I18nProvider } from './i18n';
import { createAppTheme } from './theme';
import './styles.css';

function Root() {
  const [preference, setPreference] = useState<PaletteMode | 'system'>('system');
  const systemPrefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const mode: PaletteMode = preference === 'system' ? (systemPrefersDark ? 'dark' : 'light') : preference;
  return <ThemeProvider theme={createAppTheme(mode)}><CssBaseline /><I18nProvider><App onThemeMode={setPreference} /></I18nProvider></ThemeProvider>;
}

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Root /></React.StrictMode>);
