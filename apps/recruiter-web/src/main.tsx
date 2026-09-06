import React from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import type { PaletteMode } from '@mui/material/styles';
import App from './ReferenceRecruiterApp';
import { I18nProvider } from './i18n';
import { createAppTheme } from './theme';
import './styles.css';

function Root() {
  const systemPrefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const mode: PaletteMode = systemPrefersDark ? 'dark' : 'light';
  return <ThemeProvider theme={createAppTheme(mode)}><CssBaseline /><I18nProvider><App /></I18nProvider></ThemeProvider>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><Root /></React.StrictMode>);
