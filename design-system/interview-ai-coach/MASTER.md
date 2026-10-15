# Blue AI Interview Coach — Cognitive Prep

This system follows the user's existing Stitch project, **Blue AI Interview Coach**, and its Cognitive Prep theme. The source screens are the Bento practice home, live interview room, Executive Punch results, and High Impact job discovery. Extend their cobalt identity to authentication, setup, inbox, and profile without replacing those screen concepts with a new visual theme.

## Design tokens

| Role | Value |
|---|---|
| Deep cobalt / primary | `#1E40AF` |
| Cobalt action / accent | `#2563EB` |
| Soft blue surface | `#EFF6FF` |
| Canvas | `#F6F8FD` |
| Card surface | `#FFFFFF` |
| Main text | `#0F172A` |
| Supporting text | `#475569` |
| Quiet border | `#D8E2F0` |
| Success | `#15803D` |
| Caution | `#B45309` |
| Error | `#B91C1C` |

- Headlines use **Space Grotesk**; body text uses **Manrope**; numeric and telemetry labels use **JetBrains Mono**.
- Follow an 8 px spacing rhythm. Use 16–24 px card radii, light borders, and restrained blue shadows.
- Keep primary actions high contrast and at least 48 px high; all touch targets must be at least 44 px.
- Light mode is the reference for the Stitch screens. Dark mode uses navy surfaces with blue accents and preserves the same hierarchy.

## Layout patterns

### Home — Master Bento

- Compact brand, notification action, and learner avatar above a short greeting.
- One cobalt-gradient practice hero with a clear interview CTA and a secondary presentation action.
- Three compact quick-practice Bento cards, followed by a seven-day activity strip.
- Feature a real job listing when one is available. Keep leaderboard preview below the main practice and career actions.
- Use the floating capsule navigation. The app has five working destinations, so retain all five even when a reference shows fewer.

### Live interview room

- Put the current question and progress first, then the candidate camera preview and answer controls.
- Keep timer, recording state, camera/microphone consent, and network/processing feedback visible.
- Do not show face-confidence or emotion percentages as live facts unless the device pipeline produced them.

### Results — Executive Punch

- Lead with the real evaluation state. Show a score and breakdown only after a successful evaluation.
- Keep evidence, strengths, next steps, audio/coaching status, and non-verbal analysis in separate, readable cards.
- Missing analysis is labeled unavailable; it is never represented as zero or filled with sample scores.

### Job discovery — High Impact

- Search and filters sit above clear vacancy cards with company, role, location, workplace, and actual skills.
- CV comparison has an explicit processing/result state. Do not imply a match percentage before the comparison returns a score.
- Keep “apply” and “practice for this role” as distinct actions.

## Shared mobile components

- Use a floating white navigation capsule with a subtle shadow and cobalt active state, preserving Home, Practice, Jobs, Inbox, and Profile.
- Keep cards white on a near-white cool canvas; reserve the cobalt gradient for the main practice hero.
- Use calm outlined inputs and clear focus/error states. Avoid neon accents, emoji icons, decorative metric rings, and sample performance numbers.
- Use the same typography, spacing, and surfaces for login/register, practice setup, conversations, notifications, and profile/privacy controls.
- Preserve existing app behavior, Vietnamese localization, loading/error/empty states, consent, and actual API data while restyling.
