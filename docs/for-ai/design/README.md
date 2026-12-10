# Design (for AI)

Purpose: the design rules, where the tokens and mockups live, and how screenshots are made. Last update: 2026-12-10.

- **Source:** [`06c-ui-design.md`](../../brainstorming/06c-ui-design.md) (LOCKED 2026-12-08) and [`06d-mockup-plan.md`](../../brainstorming/06d-mockup-plan.md), checked against `apps/web/src` on 2026-12-10.
- Per-screen spec: [`ui-spec.md`](../ui-spec.md). Status words: [`status-labels.md`](status-labels.md).

## Mockup (source of the look)

| What | Where |
|---|---|
| Locked UI mockup ("maquette UI"), version `1796745110-dbd8` | https://claude.ai/artifact/LEQhrVkaY7VLS4Fh6eLzHD (private to Mehdi's account) |
| Design system board ("Univerwin DS") | https://claude.ai/artifact/6Wu6XuTpDtjWECHYdv8FwP (private) |
| Mockup sources, one file per board | [`docs/brainstorming/mockup-src/`](../../brainstorming/mockup-src/) (`*.dc.html`, `canvas.json`) |

The mockup is LOCKED. When the mockup and a written spec disagree, **build what the board shows** (rule used by the build loop, see LD-10 in [decisions](../strategy/decisions.md#build-loop-decisions-ld-)).

## Rules

1. **Direction "calm focus".** Learning is the content; the UI steps back. Light surfaces, one accent colour, generous spacing, motion only where it explains something.
2. **UI text in French.** Code, routes and the DB in English (NFR-UX-5). Texts avoid gender where possible (for example "Inscription" instead of "Inscrite le", LD-13); the role name uses the inclusive form "apprenant·e" (`layouts/AccountMenu.tsx`).
3. **Never colour alone.** Every state has an icon and a word ([status-labels.md](status-labels.md)).
4. **Logical CSS only** (`ps-`, `me-`, `start-`, `text-start`), never left/right (NFR-UX-4). Checked by `scripts/check-css.sh` in `pnpm check`. The foundations screen is also shot in RTL (`*-rtl.png`).
5. **Every screen has loading, empty and error states** (NFR-UX-2). Loading = skeletons shaped like the content. Empty = one sentence + the next action. Error = message from the RFC 9457 code map (P-11) + retry.
6. **Accessibility (NFR-EDU-6):** keyboard for player, quiz and builder reorder; focus enters the quiz overlay and returns to the player; visible focus ring (`--color-focus`, 2 px, offset 2 px); `aria-live` for score and upload progress; AA contrast; `prefers-reduced-motion` turns animations off.
7. **Responsive:** breakpoints `sm 640 / md 768 / lg 1024`. Learner screens are made for 375 px too. Admin works on mobile but is made for desktop.
8. **No UI kit.** Small hand-made primitives in `apps/web/src/ui/` on Tailwind. Icons from `lucide-react`. Drag-and-drop with `@dnd-kit`. Stats bars in plain CSS (A-34).

## Tokens

There is **one copy** of the tokens: `apps/web/src/index.css` (Tailwind 4 `@theme`). Do not copy them into a separate `tokens.css`; two copies would drift apart.

| Token | Value | Use |
|---|---|---|
| Accent | Tailwind `indigo-600`, hover `indigo-700`, tint `indigo-50` | Primary buttons, active nav, links, progress |
| Success | `emerald-600`, tint `emerald-50` | Completed, passed, "Juste" |
| Warning | `amber-500`, tint `amber-50` | Processing, quiz to do |
| Danger | `rose-600`, tint `rose-50` | Failed upload, "Faux", destructive |
| Neutrals | `slate-900` text, `slate-600` secondary, `slate-200` borders, `slate-50` page, white cards | |
| `--font-sans` | `'Inter Variable'` (`@fontsource-variable/inter`) | All text; tabular numbers for stats and times |
| `--radius-lg` / `--radius-xl` | 8 px / 12 px | Inputs and buttons / cards |
| `--shadow-card`, `--shadow-pop` | see `index.css` | Cards / menus, drawers |
| `--color-focus` | `#6366f1` | Focus ring |
| `--color-border-strong` | `#8190a5` | Strong borders |
| Motion | 150–200 ms ease-out; off with `prefers-reduced-motion` | |

## Screenshots

- **Folder:** [`screens/`](screens/) (94 PNG files, made on 2026-12-10 or before).
- **Made by:** the screen tests S-01…S-14 (`apps/web/e2e/screens/*.spec.ts`), command `pnpm test:screens`. Not in CI.
- **File name:** `<task>-<screen>[-<state>]-<desktop|mobile>[-rtl].png`. The number is the build task that made the screen (see [ui-spec](../ui-spec.md)).
- **Sizes:** desktop 1280 px wide (height 600–2000 px depending on the screen), mobile 375 × 812 px.
- **Review:** there is no automatic image comparison. Mehdi reviews the screenshots against the mockup by eye. Whether this review is done: TODO: confirm.
- **Leftover:** `screens/screens/` holds 88 older copies (57 identical, 31 older versions) from an earlier run. No test writes there. Waiting for Mehdi's OK to delete it.
