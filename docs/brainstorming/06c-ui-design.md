# 06c · UI design · LOCKED (2026-12-08)

Goal from §6: modern and polished, fluid for both admin and learner, every state handled, usable on mobile. Built with Tailwind + small hand-made primitives (no UI kit, R-ST-04). UI text in French.

## Direction
**"Calm focus."** Learning is the content; the UI steps back. Light, airy surfaces, one confident accent, generous spacing, rounded-xl cards, soft shadows, motion only where it explains something (quiz overlay in, progress ring filling).

## Tokens (Tailwind theme)
| Token | Value | Use |
|---|---|---|
| Accent | indigo-600 / hover indigo-700 / tint indigo-50 | primary buttons, active nav, links, progress |
| Success | emerald-600 / tint emerald-50 | completed, quiz passed, "juste" |
| Warning | amber-500 / tint amber-50 | processing, quiz pending |
| Danger | rose-600 / tint rose-50 | failed upload, "faux", destructive |
| Neutrals | slate-900 text · slate-600 secondary · slate-200 borders · slate-50 page bg · white cards | |
| Font | Inter variable (`@fontsource-variable/inter`, CSS only) · tabular numbers for stats and times | |
| Radius | `rounded-xl` cards, `rounded-lg` inputs/buttons, `rounded-full` pills | |
| Spacing | 4-px scale; page gutter `px-4 md:px-8`; max content width 1200 px | |
| Motion | 150–200 ms ease-out; none when `prefers-reduced-motion` | |
| Icons | `lucide-react` (tree-shaken SVG, light) | |
All contrasts AA (accent on white 4.5:1+). Layout uses logical utilities only (`ps-`, `me-`, `start-`, `text-start`).

## Component inventory (`apps/web/src/ui`)
Button (primary / secondary / ghost / danger, loading state) · Input, Textarea, Select, Checkbox, Switch · Card · Badge / StatusPill (draft, publié, archivé, en traitement, prêt, échec) · ProgressBar + ProgressRing · Drawer (admin edit forms) · Dialog (confirm) · Toast · Skeleton · EmptyState (icon, sentence, action) · ErrorState (message from the RFC 9457 code map, retry) · Pagination ("Charger plus" with cursor) · DataTable (sortable header, sticky on scroll) · Tabs · Tooltip.

## Layouts
- **Learner:** top bar (logo, Catalogue, Mes formations, avatar menu). Mobile: same bar, links in a sheet.
- **Admin:** left sidebar (Formations) + top bar with breadcrumb. Mobile: sidebar becomes a top sheet; tables scroll horizontally with the first column sticky.

## Key screens

**Lesson (learner) — the heart of the product**
```
┌──────────────────────────────────────────────┬───────────────────────┐
│ ‹ Formation · Chapitre 2                      │ Plan       62 % ●──── │
│ ┌──────────────────────────────────────────┐ │ ✓ 1. Intro      4:12  │
│ │                                          │ │ ▶ 2. Les bases  6:30  │
│ │                VIDEO                     │ │   ◆ Quiz (2:10) ✓     │
│ │      ┌───────── quiz overlay ────────┐   │ │ ○ 3. Pratique   5:05  │
│ │      │ Q1/3  Quelle est …            │   │ │ ◆ Quiz de fin  requis │
│ │      │ ☐ A   ☐ B   ☐ C              │   │ │                       │
│ │      │            [ Valider ]        │   │ │                       │
│ │      └───────────────────────────────┘   │ │                       │
│ ├──────────────────────────────────────────┤ │                       │
│ │ ▶ 02:10 ▓▓▓▓▓▓▓▓░░░░◆░░░░░░  06:30 1× ⛶ │ │                       │
│ └──────────────────────────────────────────┘ │                       │
│ Les bases · 6 min                             │                       │
│ [ Vidéo suivante → ]                          │                       │
└──────────────────────────────────────────────┴───────────────────────┘
```
Seek bar: watched zone in accent, **reachable limit** marked, the rest muted; ◆ quiz markers. Seeking past the limit snaps back with a toast "Vous ne pouvez pas avancer au-delà de 02:10". Mobile: plan goes under the video as a collapsible list; quiz overlay becomes a full-screen sheet.
**Quiz feedback:** score in a ring, "Réussi" / "Pas encore", each question with ✓ juste / ✕ faux (no correct answers shown), buttons "Continuer la vidéo" and "Réessayer". Score announced via `aria-live`.

**Course page (learner)**
Hero (cover, title, description, progress ring, main button "Commencer" / "Continuer : Les bases à 3:24" / "Voir mon certificat"). Below: chapters as cards with their videos and quizzes, each with a state icon (✓ terminé, ▶ en cours, ○ à faire, 🔒 quiz de fin pas encore ouvert).

**Catalogue / Mes formations**
Card grid (1 col mobile, 2 md, 3 lg): cover, title, chapter and duration counts, progress bar if enrolled. "Mes formations" adds the next action on each card. "Charger plus" button for the next page.

**Course builder (admin)**
```
┌ Formations › Python débutant          [Brouillon]   [ Publier ▾ ] ┐
│ ⚠ 1 vidéo en traitement — publication possible quand tout est prêt │
│ ┌ Chapitre 1 · Introduction                        ⋮  ≡ ┐          │
│ │ ≡ 🎬 Bienvenue        4:12   ● Prête              ⋮    │          │
│ │ ≡ 🎬 Installer       ▓▓▓▓░░ 62 %  Envoi…               │          │
│ │     ◆ Quiz à 2:10 · requis · 70 %                ⋮    │          │
│ │ [ + Vidéo (glisser un MP4 ici) ]  [ + Quiz ]           │          │
│ └────────────────────────────────────────────────────────┘          │
│ [ + Chapitre ]                                                       │
└──────────────────────────────────────────────────────────────────────┘
```
Drag handles (≡) for chapters and videos, keyboard reorder (space to pick up, arrows, space to drop). Edits open a right-side drawer (start/end follow text direction). Quiz drawer for in-video quizzes shows the video preview: scrub, "Placer le quiz ici", then questions with options and a "bonne réponse" checkbox each.

**Admin course list**
Table: cover thumb, title, status pill, inscrits, actifs 7 j, complétion (mini bar), score moyen; row click → builder; tabs Contenu / Statistiques / Apprenants on each course.

**Course stats**
Three sections of cards: chapters (horizontal completion bars), quizzes (pass rate bar + "question la plus ratée" quoted), videos (10-bucket drop-off as small CSS column chart with the biggest drop highlighted). Numbers big and tabular; one sentence of definition under each title (from DECISIONS).

**Learners list / learner detail**
Sortable table (progression, dernière activité, nom) with progress bar and best scores as pills. Detail: videos with credited % bars, then attempts as expandable rows showing each question, the answers given and ✓/✕.

**Login & certificate**
Centered card. Certificate page: a clean certificate-style card (name, course, date, code in mono) with "Imprimer" (browser print, print stylesheet); verification form with the result as a success or "code inconnu" state.

## States on every screen (NFR-UX-2)
- **Loading:** skeletons shaped like the content (no spinners on full pages).
- **Empty:** illustration-free EmptyState with one sentence and the next action ("Aucune formation pour l'instant — Créer une formation").
- **Error:** ErrorState from the RFC 9457 code map (P-11), with retry; inline field errors from `validation_failed.errors[]`.
- **Success:** toasts for saves; optimistic reorder with rollback on error.

## Accessibility (NFR-EDU-6)
Keyboard: player (space play/pause, ←/→ 5 s within the reachable zone), quiz (tab through options, enter to submit), builder reorder. Focus moves into the quiz overlay and returns to the player after. Visible focus ring (accent, 2 px offset). Labels on every control; icons have text alternatives. `aria-live="polite"` for score and upload progress. axe check in the e2e.

## Responsive
Breakpoints `sm 640 / md 768 / lg 1024`. Tested at 375 px: catalogue, course page, lesson (plan under the video, quiz as a sheet), progress. Admin is usable on mobile (tables scroll, drawers become full screen) but optimised for desktop.

## New small dependencies
`@fontsource-variable/inter` (fonts, CSS only), `lucide-react` (icons). Both light; to confirm with Mehdi like the S3 client and UUIDv7.

## Deep review (2026-12-08) · additions
**Admin speed (§6 "rapidement et sans friction")**
1. **Drop several MP4s at once** on a chapter: one video per file, title taken from the file name (editable), uploads run in parallel with their own bars.
2. **Leaving the page mid-upload** asks for confirmation (browser `beforeunload`), otherwise the upload silently dies.
3. **Failed video** row shows the reason and "Renvoyer le fichier" (re-upload route).
4. **Quiz drawer validates as you type:** at least 2 options and 1 correct answer, `atSecond` within the video; the Save button explains what's missing instead of failing on submit.

**Learner flow**
5. **Resume is visible:** on open, a short toast "Reprise à 3:24" with "Revoir depuis le début" (rewatching is always allowed).
6. **Network drop:** a small "Hors ligne, progression en attente" pill on the player while reports are queued (EDU-7); disappears when they're sent.
7. **Certificate in progress:** the course page shows "Certificat en préparation…" until the job finishes, then "Voir mon certificat".
8. **Session expired:** any 401 sends the user to login with a return link and a toast "Session expirée", so nothing is lost but the current form.
9. **Player controls** also include mute and fullscreen; the speed menu shows 1× to 2× only (P-07).

**Accessibility and RTL**
10. **Never colour alone:** every state has an icon and a word (✓ Juste, ✕ Faux, ● Prête, ⚠ Échec).
11. **Seek bar is a real slider** (`role="slider"`, `aria-valuetext="2:10 sur 6:30"`, max = reachable limit) so screen readers and keyboard get the same limit as the mouse.
12. **Direction-aware icons:** arrows and chevrons flip in RTL (`rtl:rotate-180`), matching the logical-CSS rule.

**Checked against §6, no gap:** admin builds a full course on one page, sees upload progress, places quizzes from the preview, reorders by drag-and-drop, reads stats at a glance; learner always sees where they are and the next action, the quiz lives inside the video, feedback is clear after each answer; loading, empty and error states on every screen; usable at 375 px.

## Admin deep review (2026-12-08) · additions

**Course list**
- A1. "Nouvelle formation" asks for the **title only**, then opens the builder; description and cover come later. Fastest path to content.
- A2. Status tabs: Toutes · Brouillons · Publiées · Archivées (API `status` filter).

**Builder**
- A3. **Course settings drawer:** title, description, cover with upload bar and preview.
- A4. **Editing a published course:** a banner says changes are live for learners; new videos stay hidden from learners until ready (A-05).
- A5. **Status actions in one menu:** Publier / Republier (from archived) / Archiver / Supprimer. Publish blockers are **clickable**: each scrolls to the video or chapter at fault.
- A6. **Drag a video into another chapter** (supported by the API); its in-video quizzes move with it.
- A7. **Upload checks before sending:** MP4 only, max 500 MB, clear message otherwise; no wasted presign.
- A8. **"+ Quiz" on a video** is disabled until the video is ready, with a tooltip saying why (the duration is needed).
- A9. **Quiz drawer:** placement "Pendant la vidéo / Fin de chapitre" (end option disabled if one exists), pass score slider default 70 %, "Requis pour le certificat" switch default on, questions reorderable by drag.
- A10. **Editing a question that learners already answered:** inline note "Les tentatives passées gardent la version d'origine" (§3.5 made visible).
- A11. **Unsaved changes** in a drawer: closing asks to confirm.
- A12. **Delete confirmation** says what is kept: "La progression et les tentatives des apprenants sont conservées."

**Stats**
- A13. **Small numbers shown as counts too** ("2 / 3 apprenants", not only "67 %"): honest with the seed's 3 learners and any small cohort.
- A14. Most-missed question shows its text and its correct rate; each block has an empty state "Pas encore de données".

**Learners**
- A15. Quiz scores don't become one column per quiz: the list shows "3 / 4 quiz réussis" + average best score, details in the learner page.
- A16. **Learner detail header:** name, email, enrolled on, progress, last activity, certificate code if issued. Attempts grouped by quiz, best one highlighted, with time taken (`startedAt` → `submittedAt`, EDU-1).

**Deliberately not added:** search, bulk actions, admin "preview as learner", multi-admin conflict handling. Not in the brief; would cost time without moving a graded criterion.

## Learner deep review (2026-12-08) · additions

**Catalogue & course page**
- L1. Card without a cover gets a generated gradient with the course initials (seed and new courses still look finished). Enrolled cards show an "Inscrit" badge and the progress bar.
- L2. **One click to start:** "S'inscrire et commencer" enrols and opens the first video (no separate enrol step).
- L3. Outline shows each quiz as "requis" or "facultatif", with best score and ✓ if passed. Above it, **what's left in words:** "Il vous reste 3 vidéos et 1 quiz requis avant le certificat."
- L4. Locked end-of-chapter quiz says why: "Terminez « Pratique » pour débloquer ce quiz."
- L5. Archived course (enrolled learners only): banner "Formation archivée, vous pouvez la terminer."

**Lesson & player**
- L6. **"Vidéo validée ✓" toast** when credit crosses 90 %: the learner learns the rule by seeing it.
- L7. **End card** when a video ends: ✓ + the next item (next video or the chapter quiz) with a "Suivant" button. No autoplay (calm, accessible).
- L8. **Completed video = free seeking.** Once a video is validated, the player lets the learner jump anywhere to revise; credit no longer matters for it. (Logged as P-13.)
- L9. **Replaying past an already-submitted quiz** doesn't pause again; its marker is clickable to "Refaire le quiz".
- L10. **Fullscreen keeps the quiz visible:** fullscreen is applied to the player container, not the `<video>` element, so the overlay stays on top. On iOS Safari (video-only fullscreen), the player leaves fullscreen when a quiz starts. `playsinline` everywhere.
- L11. **Progress is sent on `pagehide`/tab hidden too** (keepalive), so closing the tab doesn't lose the last seconds.

**Quiz**
- L12. Every question says "Une ou plusieurs réponses possibles" (same text everywhere, so it reveals nothing, A-09).
- L13. Submit is disabled until every question has an answer, with the reason shown.
- L14. **Failed but can continue:** "Pas encore réussi. Vous pouvez continuer la vidéo ; ce quiz est requis pour le certificat, réessayez quand vous voulez." (§4.4 made explicit.)

**Progress & certificate**
- L15. "Mes formations" split into **En cours** (sorted by last activity) and **Terminées**; empty state links to the catalogue.
- L16. Course completed: a calm completion card (no confetti), certificate state "en préparation" → "Voir mon certificat".
- L17. Certificate page: "Copier le lien de vérification" and "Imprimer".

**Error codes in the learner UI:** `quiz_not_answered` → reopens the quiz; `not_enrolled` → enrol button; `quiz_locked` → message L4; `course_not_found` → friendly 404 with a link to the catalogue.
