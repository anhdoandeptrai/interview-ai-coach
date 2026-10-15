import { createTheme, type PaletteMode } from '@mui/material/styles';
import tokens from './tokens.json';

/** Shared blue-forward MUI theme for the learner-facing admin and recruiter tools. */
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
    shape: { borderRadius: tokens.shape.large },
    typography: {
      fontFamily: 'Inter, Roboto, Arial, sans-serif',
      h1: { fontWeight: 800, letterSpacing: '-.035em' },
      h2: { fontWeight: 800, letterSpacing: '-.03em' },
      h3: { fontWeight: 800, letterSpacing: '-.025em' },
      h4: { fontWeight: 800, letterSpacing: '-.02em' },
      button: { textTransform: 'none', fontWeight: 700 },
    },
    components: {
      MuiAppBar: { styleOverrides: { root: { backgroundColor: colors.surface, color: colors.text, backgroundImage: 'none' } } },
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 12, minHeight: 44, textTransform: 'none', fontWeight: 700, transition: 'background-color 180ms ease, border-color 180ms ease, color 180ms ease' } } },
      MuiCard: { styleOverrides: { root: { border: `1px solid ${colors.divider}`, borderRadius: tokens.shape.large, backgroundImage: 'none', boxShadow: dark ? '0 8px 24px rgba(0,0,0,.18)' : '0 8px 24px rgba(30,64,175,.06)' } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 700 } } },
      MuiTextField: { defaultProps: { variant: 'outlined', size: 'small' } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: tokens.shape.dialog, backgroundImage: 'none' } } },
      MuiTableRow: { styleOverrides: { root: { '&:last-child td': { borderBottom: 0 } } } },
      MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 12, '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2 } } } },
    },
  });
}
