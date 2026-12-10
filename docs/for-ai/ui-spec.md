# UI spec (for AI)

Purpose: for each screen, its route and file, its mockup board, its screenshots, its states, key text, and a testable "done when". Last update: 2026-12-10.

- **Sources:** the locked mockup (boards 0–14, see [design/README.md](design/README.md#mockup-source-of-the-look)), [`06c-ui-design.md`](../brainstorming/06c-ui-design.md), the build loop's decisions (LD- IDs in [decisions.md](strategy/decisions.md#build-loop-decisions-ld-)), and the code on 2026-12-10.
- **Screenshots:** `docs/for-ai/design/screens/`. "d" = `-desktop.png` (1280 px wide), "m" = `-mobile.png` (375 × 812 px).
- **Key text** is copied from the code. The full text of a screen is in its files; the error messages are in `apps/web/src/api/problem-messages.ts` (P-11).
- **Routes** are declared in `apps/web/src/app/router.tsx`.

## "Done when" for every screen

A screen is done when all of these are true:

1. Its screen test (S- ID, see [test-plan](strategy/test-plan.md#screens-s-)) passes with `pnpm test:screens`, and writes the screenshots listed below at 1280 px and 375 px.
2. Each state listed for the screen exists and has its screenshot.
3. The screenshots match the mockup board when compared by eye. There is no automatic image diff. Status of this review: TODO: confirm with Mehdi.
4. Loading, empty and error states use the shared primitives in `apps/web/src/ui/States.tsx`.
5. `pnpm check` passes (no left/right CSS) and `pnpm lint` passes (no `XMLHttpRequest` outside `api/useUpload.ts`).
6. For the lesson and quiz screens: the e2e E-02 passes, including axe with no serious or critical issue and the keyboard-only quiz.

## Learner screens

### 1. Login
| Item | Value |
|---|---|
| Route | `/login` → `routes/login.tsx` |
| Board | 1 |
| Requirements | FR-AUTH-1, NFR-EDU-9, P-12 |
| Screenshots | `20-login` (d, m), `20-login-error` (d, m) |
| States | Default; wrong credentials; locked after 429 (form disabled until reload, LD-03); "session expired" banner when the URL has a safe `?next=` |
| Key text | "Session expirée" (from the code map) |
| Test | S-11: admin lands on `/admin`, learner on `/`, Enter submits |

### 2. Mes formations (learner home)
| Item | Value |
|---|---|
| Route | `/` → `routes/home.tsx` |
| Board | 2 |
| Requirements | FR-LRN-11, P-09, P-10, P-14 |
| Screenshots | `22-home`, `22-home-empty`, `22-home-loading` (d, m) |
| States | Resume card (first unfinished course) + "En cours" + "Terminées"; empty (link to the catalogue); loading |
| Key text | "Il vous reste …", "Certificat en préparation", "Voir mon certificat" (`features/courses/MyCourseCard.tsx`) |
| Notes | Next-action links `/courses/:id/videos/:videoId?t=…` or `/courses/:id/quizzes/:quizId` (LD-05). Pages of 20 with "Charger plus" |
| Test | S-08 |

### 3. Catalogue
| Item | Value |
|---|---|
| Route | `/catalogue` → `routes/catalogue.tsx` |
| Board | 3 |
| Requirements | FR-LRN-1, A-21 |
| Screenshots | `21-catalogue`, `21-catalogue-empty`, `21-catalogue-loading` (d, m) |
| States | Grid of published courses (1 / 2 / 3 columns); enrolled cards show progress; empty; loading; error on a later page shows an inline retry |
| Key text | "Charger plus"; counter "N formations affichées" (no total: the API has none, LD-04) |
| Test | S-04 |

### 4. Course page
| Item | Value |
|---|---|
| Route | `/courses/:id` → `routes/course.tsx` |
| Board | 4 |
| Requirements | FR-LRN-2, FR-LRN-3, D-04, D-05 |
| Screenshots | `23-course-new`, `23-course-progress`, `23-course-completed`, `23-course-archived`, `23-course-loading` (d, m) |
| States | Not enrolled (outline read-only, LD-06); in progress; completed + certificate; archived for an enrolled learner; loading; 404 for a draft |
| Key text | "S'inscrire et commencer" (enrols and opens the first video) |
| Test | S-06 |

### 5. Lesson (video player)
| Item | Value |
|---|---|
| Route | `/courses/:id/videos/:videoId` → `routes/lesson.tsx`; player in `features/player/VideoPlayer.tsx` |
| Boards | 5 (desktop), 6 (mobile) |
| Requirements | FR-LRN-4…7, FR-PRG-6, P-07, P-13, NFR-EDU-6, NFR-EDU-7 |
| Screenshots | `24-lesson`, `24-lesson-loading` (d, m) |
| States | Playing with reachable zone and quiz markers; stopped at an unsubmitted quiz (opens the overlay); offline (reports queued); video validated (free seeking); end card; `not_enrolled`; `video_not_found` |
| Key text | "Reprise à m:ss", "Avance limitée à la partie déjà vue", "Hors ligne, progression en attente", "Vidéo validée" |
| Rules | Speeds 1×, 1.25×, 1.5×, 2× only. Reachable limit = max(server credit, resume point, furthest point played this visit) (LD-07). Reports: queue, `keepalive`, retry every 5 s and on `online` (LD-08) |
| Tests | S-10 (reload resumes at the last reported position); E-02 |

### 6. Quiz (in-video overlay and end-of-chapter quiz)
| Item | Value |
|---|---|
| Route | `/courses/:id/quizzes/:quizId` → `routes/quiz.tsx`. An in-video quiz redirects to the lesson with `?quiz=:quizId`, which opens the overlay |
| Boards | 5, 6, 14 |
| Requirements | FR-LRN-7…10, A-09, A-24, A-25, D-06, P-08 |
| Screenshots | `25-quiz-overlay`, `25-quiz-feedback`, `25-quiz-chapter`, `25-quiz-chapter-result`, `25-quiz-locked`, `25-quiz-loading` (d, m) |
| States | Questions (submit disabled until every question has an answer); feedback passed / not yet; chapter quiz locked (shows the video to finish); loading; submit error through the code map |
| Key text | "Une ou plusieurs réponses possibles" (on every question), "Continuer la vidéo", "Réessayer" |
| Rules | Correct options are never shown. Feedback = icon + "Réussi · 80 %" or "Pas encore réussi · …" (no score ring, LD-10). Submit keeps the same `Idempotency-Key` on retry; "Réessayer" makes a new key |
| Tests | S-13; E-02 (keyboard-only answer, axe) |

### 7. Certificate (public)
| Item | Value |
|---|---|
| Route | `/certificates/:code?` → `routes/certificate.tsx` (public, no login) |
| Board | 7 |
| Requirements | FR-PUB-1, NFR-EDU-2, NFR-EDU-3, A-26 |
| Screenshots | `26-certificate`, `26-certificate-unknown` (d, m) |
| States | Verify form; valid code (panel + certificate card); unknown or badly shaped code |
| Key text | "Certificat valide", "Imprimer", "Copier le lien de vérification", "Code inconnu", "Accueil" |
| Notes | One public page for both frames of the board (LD-11). Shows name, course, date only. The header logo and "Accueil" link to `/`, which sends a learner to Mes formations, an admin to `/admin`, a visitor to the login |
| Test | S-05 (a badly shaped code is refused before any request) |

## Admin screens

### 8. Admin home and new course
| Item | Value |
|---|---|
| Route | `/admin` → `routes/admin/home.tsx`; dialog `features/admin/NewCourseDialog.tsx` |
| Boards | 8, 9 |
| Requirements | FR-STAT-1, FR-ADM-1, P-15 |
| Screenshots | `27-admin-home`, `27-new-course` (d, m) |
| States | 4 KPIs + course table with status tabs; empty ("Aucune formation …"); new course dialog (title only, LD-11) |
| Key text | "Nouvelle formation" |
| Test | S-01 (4 indicators with counts and the course table) |

### 9. Course builder
| Item | Value |
|---|---|
| Route | `/admin/courses/:id` → `routes/admin/builder.tsx`; tree in `features/builder/BuilderTree.tsx` |
| Board | 10 (and 9 for the empty course) |
| Requirements | FR-ADM-1…5, FR-ADM-10, P-01…P-05 |
| Screenshots | `28-builder` (d, m), `28-builder-empty` (d), `28-builder-menu` (d, m), `28-builder-published` (d), `28-settings` (d, m), `29-builder-upload` (d, m), `29-cover-upload` (d, m) |
| States | Empty course; filled tree with drag handles; publish blockers shown before the click (P-04); status menu; published banner; settings drawer; upload bar; failed or interrupted upload with "Renvoyer le fichier" |
| Key text | Delete confirm: "La progression et les tentatives …" (`features/builder/StatusMenu.tsx`) |
| Rules | One video upload at a time; MP4 ≤ 500 MB checked before any request; cover saved when its upload ends (LD-12) |
| Tests | S-03 (publish, then archive with a confirmation); S-02 (a wrong file is refused before any request) |

### 10. Quiz drawer
| Item | Value |
|---|---|
| Where | Drawer inside the builder: `features/builder/QuizDrawer.tsx` |
| Board | 11 |
| Requirements | FR-ADM-6…9, P-06, A-07, A-08 |
| Screenshots | `30-quiz-drawer` (d, m), `30-quiz-drawer-end` (d) |
| States | In-video placement with the preview scrub bar; end-of-chapter placement; validation messages under the fields; note on questions that learners already answered |
| Key text | "Placer le quiz ici" |
| Rules | Moment from 0:01 to the last whole second; at least one question; empty title saved as a default title (LD-12) |
| Test | S-12 (scrub to 1:05, "Placer le quiz ici" → `atSecond` 65) |

### 11. Course stats
| Item | Value |
|---|---|
| Route | `/admin/courses/:id/stats` → `routes/admin/stats.tsx` |
| Board | 12 |
| Requirements | FR-STAT-2, A-15…A-18 |
| Screenshots | `31-stats` (d, m), `31-stats-empty` (d), `31-stats-error` (d) |
| States | KPIs, chapter bars, quiz cards with most-missed question, drop-off charts; empty ("Pas encore de données"); error |
| Notes | KPI tiles are derived from the existing route (LD-13) |
| Test | S-14 |

### 12. Learners list and learner detail
| Item | Value |
|---|---|
| Routes | `/admin/courses/:id/learners` → `routes/admin/learners.tsx`; `/admin/courses/:id/learners/:userId` → `routes/admin/learners-detail.tsx` |
| Board | 13 |
| Requirements | FR-STAT-3, FR-STAT-4, A-19 |
| Screenshots | `32-learners` (d, m), `32-learners-empty` (d), `32-learner-detail` (d, m), `32-learner-detail-open` (d) |
| States | Sortable table (opens sorted by progress, biggest first); empty; detail with videos and attempts, one attempt opened |
| Notes | Certificate column shows "Éligible" at 100 % (LD-13) |
| Test | S-09 |

## Shared parts

### 13. Foundations and layouts
| Item | Value |
|---|---|
| Code | `apps/web/src/ui/`, `apps/web/src/layouts/` |
| Boards | 0, 14 |
| Requirements | NFR-UX-2, NFR-UX-4, NFR-EDU-6 |
| Screenshots | `19-foundations`, `19-dialog`, `19-drawer` (d, m, each also `-rtl`); `19-layout-admin` (d, m), `19-layout-admin-mobile-menu`; `19-layout-learner` (d, m), `19-layout-learner-desktop-menu`, `19-layout-learner-mobile-menu` |
| States | Buttons, inputs, pills, cards, progress; dialog; drawer; toasts; skeleton, empty and error states; learner and admin layouts with their menus; RTL mirror. The layout logo links home (`/` learner, `/admin` admin); the crash page (`app/RouteError.tsx`) adds "Retour à l'accueil" next to "Réessayer" |
| Test | S-07 (layouts at each width; no horizontal overflow; logo links home; toasts sit at the inline end: right in LTR, left in RTL) |
