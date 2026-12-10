# Status labels (for AI)

Purpose: the exact word, icon and colour for every status pill in the UI. Last update: 2026-12-10.

- **Source of truth:** `apps/web/src/ui/StatusPill.tsx` (the `pills` table). This file is a copy for agents; if they differ, the code wins.
- Rule: every state shows an **icon and a word**, never colour alone (06c deep review #10).
- To add a status: add one row to `pills` in `StatusPill.tsx`, then add it here.

| Kind (code) | Label (French UI) | Icon (`lucide-react`) | Colour | Used for |
|---|---|---|---|---|
| `draft` | Brouillon | `Pencil` | neutral (slate, bordered) | Course status |
| `published` | Publiée | `CircleCheck` | success (emerald) | Course status |
| `archived` | Archivée | `Archive` | neutral | Course status |
| `uploading` | Envoi | `ArrowUp` | accent (indigo) | Video status during upload |
| `processing` | En traitement | `Clock` | warning (amber) | Video status while the probe job runs |
| `ready` | Prête | `CircleCheck` | success | Video status |
| `failed` | Échec | `CircleAlert` | danger (rose) | Video status |
| `correct` | Juste | `CircleCheck` | success | Quiz feedback per question |
| `wrong` | Faux | `CircleX` | danger | Quiz feedback per question |
| `required` | Requis | `Flag` | accent | Required quiz |
| `inProgress` | En cours | `CirclePlay` | accent | Course or video in progress |

A caller can pass its own `label` (for example a score); the icon and colour stay those of the kind.

States in the API and the matching pill:

| Entity | API values | Pills |
|---|---|---|
| Course | `draft`, `published`, `archived` (A-04) | `draft`, `published`, `archived` |
| Video | `uploading`, `processing`, `ready`, `failed` (FR-ADM-5) | same names |
