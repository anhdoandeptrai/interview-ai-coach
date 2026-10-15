# Stitch prompts — Interview AI Coach / Cognitive Prep

Use the existing [Interview AI Coach Stitch project](https://stitch.withgoogle.com/projects/15503476953920862192) and its user-authored screens as the source of truth. Edit those screens in place or extend them within this project; do not create a parallel project or replace them with unrelated concepts. The MCP API key must stay outside the repository.

## Shared design-system prompt

```text
Refine the existing Cognitive Prep design system for Interview AI Coach, a Vietnamese mobile app with account access, interview and presentation practice, PDF/CV processing, camera and microphone capture, speech transcription, optional on-device facial-expression analysis, evidence-based session reports, job search/CV match, applications, notifications, leaderboard, and recruiter messaging. Keep the project's visual identity: deep cobalt #1E40AF, electric blue #3B82F6, pale blue/slate canvas #F8FAFC, white surfaces, dark slate text #0F172A, teal success #10B981, amber warning #F59E0B, and red critical state #EF4444. Use Space Grotesk for headings, Manrope for body copy, and JetBrains Mono only for metrics and telemetry. Use a mobile-first 8px spacing rhythm, 16px page margins, 16px cards, crisp hairline borders, restrained shadows, readable Vietnamese, safe-area-aware fixed actions, and 44px minimum touch targets. Preserve existing information architecture and real app functionality. Do not fabricate scores, match percentages, AI capabilities, or data; communicate local processing and consent accurately. Avoid pink/purple as the main accent, emoji icons, neon, excessive gradients, tiny text, and decorative clutter.
```

## Prompt applied through Stitch MCP

This prompt was applied to the existing live practice, practice report, and job discovery screens in the current project:

```text
Redesign these existing user-authored Interview AI Coach screens in place, using the app's actual mobile capabilities and the existing Cognitive Prep design system. Retain the screens' purpose and Vietnamese content, preserve working product concepts, and make the set feel like one polished mobile app. Do not create another project or an unrelated concept, and do not invent functions that are absent from the product.

Use the project's cobalt visual identity: #1E40AF primary, #3B82F6 interactive accent, soft blue/slate canvas, white surfaces, Manrope body, Space Grotesk headings, JetBrains Mono only for compact metrics, 8px spacing rhythm, 16px page margins, restrained 16px card radius, clear contrast, 44px minimum touch targets, and iOS/Android safe areas. Keep screens compact at 390px width, with clean Vietnamese labels and enough vertical space for real content.

Ground every screen in these current app features:
- Live practice: a prepared interview question set, camera and microphone status, elapsed/remaining time, speech transcription, optional on-device facial-expression summary when consent is enabled, per-question notes, save/submit answer, and finish session.
- Practice report: total score, rubric breakdown, strengths, focused improvements, per-answer feedback, optional on-device coaching signals, evaluation status, and follow-up coaching chat.
- Job discovery: live search and category filters, job cards with organization and role details, CV matching with score and skill gaps, saved/applied status, and starting practice for a selected role.

For the live room prioritize the speaking area and controls. For the report prioritize score comprehension and the next concrete action. For jobs prioritize search, match summary, skill gap, and application state. Preserve the user's existing composition where it works, but improve hierarchy and legibility. Render all user-facing copy in Vietnamese.
```

## Mobile screens

### Login and registration

```text
Design the Vietnamese login screen for Interview AI Coach as a polished native mobile app. Show a compact brand mark, a clear welcome heading, email and password fields with labels and password visibility, a full-width blue sign-in action, inline errors/loading state, and a secondary create-account action. Add the corresponding create-account state with display name, email, password, confirmation, validation, and back navigation. Keep the form accessible, calm, and easy to use one-handed. Follow the project's blue design system; no social sign-in unless a working provider exists.
```

### Home and practice entry

```text
Design the learner home dashboard for Interview AI Coach on a 390x844 phone. Show the learner greeting, notifications and profile avatar; a single prominent blue interview-practice hero with a direct start action; a quieter presentation-practice action; then a compact practice streak/session summary and a three-person leaderboard preview. Make the next action obvious, keep text concise in Vietnamese, use accessible contrast, and follow the project design system.
```

### Practice setup

```text
Design a Vietnamese interview setup screen for a mobile coaching app. Let the learner choose Interview or Presentation mode, select 3/5/8/10 questions and a 5/10/15/20 minute duration, confirm practice language, and choose a CV or presentation document when needed. Use clear selected states, brief mode descriptions, and a persistent full-width blue create-session action near the bottom. Follow the project design system and avoid crowded controls.
```

### Live camera practice

```text
Design a live mobile mock-interview room for Interview AI Coach. The active question must be the visual priority and remain fully readable above a camera preview. Show remaining time, question progress, microphone/camera state, explicit consent/capture indicator, a large answer control, and clear next/finish actions. The layout must fit a phone screen without controls covering the question or preview. Use calm blue surfaces, high contrast, and Vietnamese labels; no fake AI score during a live session.
```

### Practice results and coaching

```text
Design the completed interview results screen in Vietnamese. Lead with a clear processing/success/failure status and an evidence-based score when available. Show labeled score dimensions with progress bars, a concise summary, strengths, two or three improvement actions, and a separate non-verbal/coaching section that says when there is insufficient data. Include a retry action for failed analysis and a post-session question composer. Use blue as the dominant accent, and never represent missing data as zero.
```

### Job discovery and CV match

```text
Design a mobile job discovery screen for Interview AI Coach. Include search, simple filters, readable job cards with title/company/location/type, required skill chips, saved/applied state, and a clear CV-to-job match action with an honest processing state. The detail sheet should show role summary, requirements and a primary blue apply/practice action. Use Vietnamese and the shared blue system. Do not fabricate match percentages when analysis has not completed.
```

### Inbox and profile

```text
Create two matching Vietnamese mobile screens for Interview AI Coach: (1) an inbox list with recruiter/company avatar, job title, last message, timestamp and unread state; (2) a profile/settings screen with editable learner details, CV status, language, privacy controls, and separate opt-ins for AI text processing and facial-expression scoring. Keep privacy copy short but explicit, show saved/error states, and use the shared blue system.
```

## Web workspaces

### University admin

```text
Redesign the Interview AI Coach university administrator workspace as a modern blue-and-navy desktop web app. Include persistent dark-navy navigation, bright-blue active state, a compact top bar, activity and coaching KPIs, a labeled trend chart with accessible alternative, recent learner activity, learner search/filter/table, organization verification, AI governance and settings. Use responsive layouts, realistic Vietnamese content, calm blue-gray surfaces, readable 14 px+ body text, and explicit loading/empty/error states. Avoid pink accents, tiny dense tables, ornamental charts and decorative gradients.
```

### Recruiter workspace

```text
Redesign the Interview AI Coach recruiter portal as a polished blue-and-navy hiring workspace. Include persistent navigation, a KPI dashboard, open opportunities, candidate pipeline, searchable talent list, application evidence, recruiter inbox and profile/company settings. Use clear status labels, readable Vietnamese tables, responsible CV match explanations, accessible empty/loading/error states, and a strong blue primary-action hierarchy. Avoid pink/purple accents and fabricated candidate metrics.
```
