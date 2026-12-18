# Interview AI Coach — Blue Design System

Flutter keeps its existing tokens in `packages/design-system/tokens.json`. Admin and Recruiter use the published `@cas/common-ui` package, with the blue `shadcn-mira-sky` preset, adaptive density, and project/user-scoped preferences.

## Brand and color

- Primary: `#2563EB`; hover/dark: `#1D4ED8`; pale action surface: `#DBEAFE`.
- Secondary: teal `#0F766E`; supporting sky accent: `#0369A1`.
- Light app background: `#F4F8FF`; surface: `#FFFFFF`; elevated surface: `#EFF6FF`.
- Main text: `#0F172A`; secondary text: `#475569`; divider: `#D8E2F0`.
- Dark background: `#0B1220`; surface: `#121C2E`; primary: `#93C5FD`.
- Keep green for success, amber for warning, and red for errors. Never use color alone to communicate status.

## Type and layout

- Use the platform sans-serif stack (`Inter`, then native system fallback) with clear Vietnamese diacritics.
- Use strong, concise headings; body text should remain at least 14–16 px and secondary text must stay readable.
- Spacing scale: 4, 8, 16, 24, 32, 48 px.
- Cards use 16–24 px corner radii, thin blue-gray borders, and restrained shadows. Buttons have at least 44 px touch height.
- Use white or near-white surfaces with blue reserved for the main action and active navigation. Teal and sky blue are supporting accents.

## Interaction and accessibility

- Keep visible focus states, semantic labels, and 4.5:1 text contrast.
- Respect reduced-motion settings; keep transitions short and avoid movement that shifts layout.
- Mobile camera controls must not cover the active question or consent/capture indicators.
- Result screens distinguish pending, failed, and completed analysis. Never display missing coaching data as a zero score.

## Implementation

- Flutter: Material 3 with `AppTheme` and semantic `ColorScheme` roles.
- Web: MUI `createWebTheme` and shared `workspaceTokens`; role screens should not add independent brand colors.
- Use theme tokens rather than hand-coded brand hex values. Use Material Icons consistently in Flutter and MUI icons on web.
