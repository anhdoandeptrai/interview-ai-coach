import type { ReactNode } from 'react';
import { Box, Toolbar, Typography } from '@mui/material';
import { WebSidebar, type WebNavItem } from './web-components';
import { workspaceTokens } from './role-workspace';

/**
 * The shared desktop composition used by the university and recruiter workspaces.
 * The shell intentionally owns geometry; role apps only provide content and actions.
 */
export function WebWorkspaceShell({
  title,
  navigation,
  toolbar,
  children,
}: {
  title: string;
  navigation: WebNavItem[];
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  return <Box className="workspace-shell" sx={{ minHeight: '100vh', display: 'flex', bgcolor: workspaceTokens.background, color: workspaceTokens.ink }}>
    <WebSidebar items={navigation} />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Box component="header" sx={{ height: 64, bgcolor: workspaceTokens.surface, borderBottom: '1px solid ' + workspaceTokens.border, display: 'flex', alignItems: 'center', px: { xs: 2, sm: 3 }, position: 'sticky', top: 0, zIndex: 10 }}>
        <Toolbar disableGutters sx={{ width: '100%', minHeight: '64px !important', gap: 2 }}>
          <Typography variant="h6" sx={{ flex: 1, fontWeight: 800, color: workspaceTokens.ink }}>{title}</Typography>
          {toolbar}
        </Toolbar>
      </Box>
      <Box component="main" sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1440, mx: 'auto' }}>{children}</Box>
    </Box>
  </Box>;
}
