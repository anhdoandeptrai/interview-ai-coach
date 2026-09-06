# Interview AI Coach Material 3 Design System

Nguồn tạo gợi ý: `design-system/interview-ai-coach/MASTER.md` được sinh từ skill `ui-ux-pro-max`. File này là lớp implementation cho Flutter Material 3 và React MUI.

## Tokens

- Shared source: `packages/design-system/tokens.json`
- Light primary: `#B83E6B`; dark primary: `#F3A0BE`
- Light surface/background: `#FFFFFF` / `#FFF9FB`; dark surface/background: `#21151B` / `#1A1015`
- Light text: `#321B26`; dark text: `#FFEAF1`
- Secondary: `#7F5A68` light / `#E6A9BA` dark
- Tertiary: `#765C9E` light / `#D1B8F4` dark
- Error: `#BA1A1A` light / `#FFB4AB` dark
- Spacing: 4, 8, 16, 24, 32, 48 px
- Motion: 150–300 ms; honor `prefers-reduced-motion` and Flutter reduced-motion settings.

## Material rules

- Flutter: `ColorScheme.fromSeed`, `useMaterial3: true`, `Theme.of(context).textTheme`, `Semantics`, `LayoutBuilder`.
- React: MUI `ThemeProvider`, semantic HTML, visible focus ring, labeled controls, focus-trapped dialogs.
- Shared web primitives: `WebSidebar`, `PageHeader`, `StatCard`, `StatusChip`, `LoadingState` and `EmptyState` are exported from `@interview/design-system` and consumed by both Admin and Recruiter; role-specific screens only provide their navigation items and data.
- Use Material components before custom components: AppBar, NavigationRail/Drawer, Card, Chip, Dialog, Snackbar, Skeleton, ProgressIndicator.
- Charts must have labels and a table alternative; color cannot be the only encoding.
- Do not use emoji as UI icons. Use Material Symbols or one consistent SVG icon set.
- Do not use layout-shifting hover transforms; keep clickable states visible and stable.
- Test at 375, 768, 1024 and 1440 px, including keyboard, screen reader and dark mode.

## First page overrides

- Practice: camera preview must not cover the question; consent and capture status stay visible.
- Result: split content, voice and non-verbal data; show `insufficient data` instead of score 0.
- Admin dashboard: dense but readable KPI cards, server-side filters, skeleton/loading, empty/error/retry states.
