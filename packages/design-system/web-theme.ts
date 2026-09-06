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
    typography: { fontFamily: 'Inter, Fira Sans, Roboto, Arial, sans-serif' },
    components: {
      MuiAppBar: { styleOverrides: { root: { backgroundColor: colors.surface, color: colors.text, backgroundImage: 'none' } } },
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 12, minHeight: 42, textTransform: 'none', fontWeight: 700 } } },
      MuiCard: { styleOverrides: { root: { border: `1px solid ${colors.divider}`, borderRadius: tokens.shape.large, backgroundImage: 'none', boxShadow: dark ? '0 8px 24px rgba(0,0,0,.18)' : '0 8px 24px rgba(103,45,73,.06)' } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 700 } } },
      MuiTextField: { defaultProps: { variant: 'outlined', size: 'small' } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: tokens.shape.dialog, backgroundImage: 'none' } } },
      MuiTableRow: { styleOverrides: { root: { '&:last-child td': { borderBottom: 0 } } } },
    },
  });
}
