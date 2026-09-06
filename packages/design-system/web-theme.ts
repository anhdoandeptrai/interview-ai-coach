import { createTheme, type PaletteMode } from '@mui/material/styles';
import tokens from './tokens.json';

/** Shared MUI theme for the university-admin and recruiter web shells. */
export function createWebTheme(mode: PaletteMode = 'light') {
  const dark = mode === 'dark';
  const colors = tokens.colors[mode === 'dark' ? 'dark' : 'light'];
  return createTheme({
    palette: dark
      ? {
          mode: 'dark',
          primary: { main: colors.primary, dark: colors.primaryDark, light: colors.primaryLight, contrastText: colors.onPrimary },
          secondary: { main: colors.secondary, contrastText: colors.text },
          info: { main: colors.tertiary },
          success: { main: colors.success },
          warning: { main: colors.warning },
          error: { main: colors.error },
          background: { default: colors.background, paper: colors.surface },
          text: { primary: colors.text, secondary: colors.textSecondary },
          divider: colors.divider,
        }
      : {
          mode: 'light',
          primary: { main: colors.primary, dark: colors.primaryDark, light: colors.primaryLight, contrastText: colors.onPrimary },
          secondary: { main: colors.secondary, contrastText: colors.onPrimary },
          info: { main: colors.tertiary },
          success: { main: colors.success },
          warning: { main: colors.warning },
          error: { main: colors.error },
          background: { default: colors.background, paper: colors.surface },
          text: { primary: colors.text, secondary: colors.textSecondary },
          divider: colors.divider,
        },
    shape: { borderRadius: tokens.shape.medium },
    typography: { fontFamily: 'Fira Sans, Inter, Roboto, Arial, sans-serif' },
    components: {
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 12, minHeight: 42, textTransform: 'none', fontWeight: 700 } } },
      MuiCard: { styleOverrides: { root: { border: `1px solid ${colors.divider}`, borderRadius: tokens.shape.large, backgroundImage: 'none' } } },
      MuiTextField: { defaultProps: { variant: 'outlined', size: 'small' } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: tokens.shape.dialog, backgroundImage: 'none' } } },
      MuiTableRow: { styleOverrides: { root: { '&:last-child td': { borderBottom: 0 } } } },
    },
  });
}
