# Decisions log (taken by the loop, reviewed by Mehdi)

Each task session appends one block per decision it took on its own instead of stopping.
Format: `### NN · title`, then What / Why / Assumed / Undo.

### loop · screenshots are not locked docs (2026-12-09, Mehdi)
- What: the loop's locked-docs check now ignores `docs/for-ai/design/screens/`.
- Why: screen tasks must save screenshots there; task 19 failed only because of this.
- Assumed: screenshots are review material, never a locked doc.
- Undo: remove `! -path 'docs/for-ai/design/screens/*'` from `locked_sum` in `docs/brainstorming/loop/loop.sh`.

### 19 · task 19 restored by hand after the loop's false failure (2026-12-09)
- What: the 6 commits from the second run (branch `failed/task-19`) were cherry-picked onto main after task 33; full `pnpm verify` green (743 tests); 19 marked done.
- Why: the code was finished; only the loop's locked-docs check (screenshots) had failed it.
- Assumed: task 19's own notes in LEARNINGS stand ("apprenant·e" for every learner; Tailwind 4 tokens in `index.css`; one middle commit does not typecheck alone, HEAD is green).
- Undo: `git revert` the 6 `(web)` commits from `build(web): add web dependencies…` to `test(web): add foundations test page…`.

### 20 and 21 · Login: expired banner and lockout
- What: the "Session expirée" banner shows when the URL has a safe `?next=`. After a 429 the form (fields, eye button, submit) stays disabled until the page is reloaded; the message is the shared map text (15 minutes), not the board's "1 minute".
- Why: the board shows the variant for "401 on a protected page", and `loginPath` only adds `next` there (not for `/`); the API sends no retry delay the client can read, so a countdown would be invented.
- Assumed: a redirect from `/` has no banner (the toast still shows); a reload is an acceptable way out of the lock.
- Undo: change `next && !failure` in `routes/login.tsx` (e.g. add an `expired=1` param in `loginPath`); drop `setLocked` to unlock on edit.

### 20 and 21 · Catalogue counter, finished badge and gradients
- What: under "Charger plus" the text is "N formations affichées" (no "sur 14"). A 100 % course shows the board's "Terminée" badge and "Revoir". Covers without image get a gradient picked from the course id (6 colour pairs). Error on a later page shows an inline error with retry; the first-page error uses the shared card.
- Why: the API has no total count, so "sur 14" cannot be shown; the board's colours per course are not specified, so a stable hash picks one.
- Assumed: the course page path is `/courses/:id` (04-product); the board's header link and the layout already point to `/catalogue`.
- Undo: edit `routes/catalogue.tsx` (counter) or `GRADIENT_ENDS` in `features/courses/course-format.ts`.

### 22 and 23 · Home deep links, completion date and routes
- What: next-action links are `/courses/:id/videos/:videoId?t=<resumeAt>` and `/courses/:id/quizzes/:quizId` (builder in `features/courses/next-action.ts`, shared with the course page). "Terminée le …" on the home uses `lastActivityAt` (the API has no completion date). The Reprendre card is the first not-finished course of the list; it is not repeated under En cours. Home greeting reads "Bonjour Sara, reprenez où vous en étiez." (gender-neutral). Home loads pages of 20 with "Charger plus". Fixed 2 lint errors in the task 21 test `e2e/screens/catalogue.spec.ts` so `pnpm lint` is green.
- Why: tasks 24/25 do not fix the quiz URL; the contract has no `completedAt`; the board shows the resume course apart from the list.
- Assumed: task 24 reads `?t=` (or may ignore it and use `resumeAt` from the outline); task 25 may serve `/courses/:id/quizzes/:quizId` or change `nextActionPath`.
- Undo: change `nextActionPath` in `features/courses/next-action.ts` (one place for home and course page).

### 22 and 23 · Course page details
- What: (1) the course page shows the outline for a not-enrolled learner too, as read-only rows (no links); (2) the completion card says "Formation terminée" without a date (the contract has no completion date; the board shows "le 2 déc. 2026"); (3) outline rows: videos link to `/courses/:id/videos/:videoId`, quizzes to `/courses/:id/quizzes/:quizId` (locked end quiz is not a link); (4) quiz rows use the board's labels by placement ("Quiz de fin de chapitre", "Quiz dans la vidéo · à 3:20") instead of the quiz title; (5) the logic file is `outline-state.ts`, not `outline.ts`, because macOS is case-insensitive and `Outline.tsx` clashed with it; (6) "S'inscrire et commencer" on a course with no video enrols and stays on the page.
- Why: the board's non-enrolled frame is cropped to the hero, FR-LRN-2 wants the outline; no date field exists; routes for 24/25 are not fixed yet.
- Assumed: tasks 24/25 use the URLs above.
- Undo: `features/courses/Outline.tsx` (`to` for non-enrolled rows), `routes/course.tsx` `Certificate`, `quizLabel` in `outline-state.ts`.

### 24 · Quiz hand-over until task 25
- What: when playback reaches an unsubmitted quiz marker (or the server answers 409 `quiz_not_answered`), the player pauses on the quiz second and shows board 14's toast "Quiz à faire d'abord · Répondez au quiz à 0:30 pour continuer la vidéo." with "Ouvrir le quiz" → `/courses/:id/quizzes/:quizId` (the URL chosen in 22/23, not served yet). An unsubmitted quiz also stops playback after the video is validated (free seeking never skips it, the server would refuse with 409).
- Why: the overlay is task 25's scope; board 14 shows this exact toast for the 409.
- Assumed: task 25 replaces `openQuiz` in `routes/lesson.tsx` with its overlay and updates `submitted` on the markers.
- Undo: edit `openQuiz` in `apps/web/src/routes/lesson.tsx`.

### 24 · Player details the boards and the contract leave open
- What: (1) no "Sous-titres" button (board 5 shows one, captions are out of scope §7); (2) poster = the course `coverUrl` (the playback response has no poster); (3) reachable limit = max(server `creditedSeconds`, `resumeAt`, furthest point played in this visit); free seeking when `completed` or ≥ 90 % credited; slider `aria-valuemax` = that limit; (4) on mobile the mute button and the "Avance limitée…" hint are hidden (board 6 shows only play, time, speed, fullscreen); (5) end card after the last video of the course: "C'était la dernière vidéo de la formation." + "Voir la formation"; (6) `?t=` is honoured but kept inside the reachable zone; (7) the lesson has no list, so its "empty" case is a video missing from the outline → `video_not_found` error card; `not_enrolled` shows the P-11 message with "S'inscrire et commencer" (enrols in place).
- Why: not specified on the boards or in the contract; picked the smallest choice that keeps the rules (FR-LRN-6, P-07, P-13).
- Assumed: the outline of the course page is the source for the end card's next item (next video, or the chapter-end quiz after the chapter's last video).
- Undo: `features/player/VideoPlayer.tsx` (controls, end card), `features/player/lesson-state.ts` (`nextItem`), `routes/lesson.tsx` (poster, error states).

### 24 · Offline queue policy
- What: reports go one at a time, in order, all with `keepalive`. A network error or a 5xx holds the queue ("Hors ligne, progression en attente" pill); new reports wait behind it; the queue retries every 5 s and at once on the `online` event. A 4xx drops the report (409 `quiz_not_answered` opens the quiz, 404 `video_not_found` shows a toast).
- Why: EDU-7 / L11 ask for keepalive + retry; sending held reports while offline would only fail again.
- Assumed: no cap on the queue (one report per 15 s is small).
- Undo: `RETRY_MS` and `failureOutcome` in `features/player/report-queue.ts`.

### 24 · Loop: verify:task does not stop on a red static check
- What: nothing changed. Seen: in `scripts/verify-task.sh`, `pnpm lint && pnpm typecheck && pnpm check && pnpm check:gen` runs under `set -e`, but a failure inside an `&&` list does not stop bash, so the script went on and its exit code came from the last vitest command. A red `pnpm check` (CSS grep) printed its error and the script still ended 0. This task fixed the error and re-ran it; the final run has no error at all.
- Why: docs/scripts outside the task scope; the manager should know a green `verify:task` can hide a red static check.
- Assumed: the manager reads the log, or fixes the script.
- Undo / fix: in `scripts/verify-task.sh`, end that line with `|| exit 1`, or split it into four lines.

### 25 · Feedback header: icon, not a score ring
- What: the feedback shows a ✓/✕ icon with "Réussi · 80 %" / "Pas encore réussi · 50 % (70 % requis)", as boards 5 and 6 draw it. No `ProgressRing`.
- Why: the spec says "score ring", but the LOCKED mockup shows no ring; "build what the board shows".
- Assumed: the board wins over the spec's wording.
- Undo: put `<ProgressRing value={result.score} />` in `QuizResult` (`apps/web/src/features/quiz/QuizParts.tsx`).

### 25 · Acceptance tests that need the real API
- What: "double click → one POST attempt row (check via API)" and "no correct option in network responses" are checked in the browser test with a mocked API: a double click sends exactly one POST with one UUID `Idempotency-Key`; a retry (409 `request_in_progress`) keeps the key; "Réessayer" makes a new key; no option label and no `isCorrect` in the DOM after submit. The server side (same key → one attempt row; deep scan of quiz GET/POST for `isCorrect`) is already tested by task 17 (`@critical`).
- Why: E2E against the real stack runs only in tasks 34 and 36 (loop rule).
- Assumed: task 34 covers the full path on the real stack.
- Undo: add a real-stack check in `apps/web/e2e/learner.spec.ts` (task 34).

### 25 · Added @axe-core/playwright (dev) to apps/web
- What: `pnpm --filter @univerwin/web add -D @axe-core/playwright`; the quiz screens test runs axe on the open overlay, on the feedback and on the chapter quiz page (0 violations).
- Why: the spec asks for axe; R-ED-06 names this exact package.
- Assumed: task 34 reuses it.
- Undo: remove it from `apps/web/package.json` and the axe lines in `e2e/screens/quiz.spec.ts`.

### 25 · Quiz flow details
- What: (1) `/courses/:id/quizzes/:quizId` of an in-video quiz redirects to `/courses/:id/videos/:videoId?quiz=:quizId`, which opens the overlay; the playhead moves to the quiz second only if it is inside the reachable zone (no skipping ahead). (2) A 409 `quiz_not_answered` from a progress report opens the overlay directly (06c "reopens the quiz"); the board-14 toast from task 24 is gone. (3) The overlay has no close button before submit (only "Fermer" when the quiz fails to load). (4) "Continuer la vidéo" closes it, starts playback and puts focus on the play/pause button. (5) A submitted marker becomes a button "Refaire le quiz à 4:10" (L9). (6) Passed in-video text is "La vidéo reprend où vous l'avez laissée." without the board's "Bonne réponse." (quizzes can have several questions). (7) Chapter-end result buttons: "Réessayer" (if failed) + "Chapitre suivant" (or "Voir la formation" after the last chapter) on desktop and mobile; board 6 shows "Revoir le chapitre" on mobile. (8) Locked chapter quiz: L4 reason + link "Reprendre « vidéo »". (9) Submit retries: `request_in_progress` up to 5 times 1 s apart, network/5xx twice, always with the same key.
- Why: not drawn on the boards or written in the spec; smallest choice that keeps FR-LRN-7/8/9/10 and L9–L14.
- Assumed: nothing else depends on the toast.
- Undo: `apps/web/src/routes/quiz.tsx`, `features/player/VideoPlayer.tsx` (`retakeQuiz`, `closeQuiz`), `features/quiz/quiz-rules.ts` (`resultHeadline`), `features/quiz/ChapterQuiz.tsx`, `features/quiz/use-quiz-attempt.ts` (`retrySubmit`).

### 26 and 27 · Certificate page is one public view
- What: `/certificates/:code?` is one public page (logo header only): verify form, green "Certificat valide" panel, the certificate card, "Imprimer" and "Copier le lien de vérification" (toast "Lien copié"). Logged-in menu and "back to course" link of board 7's first frame are not built.
- Why: the route is public and the API returns no course id or session; one page for both frames is the least code. A 422 on a malformed code shows "Code inconnu" like a 404.
- Assumed: showing the panel and the card together is fine for a valid code.
- Undo: add `useMe` + `LearnerLayout` around the page in `routes/certificate.tsx`.

### 26 and 27 · New course sends the title as its description
- What: the dialog asks only for the title (board 9, A1); the request is `{title, description: title}`. Tabs show no counts and the completion bar shows `completionRate` with "x / y terminées".
- Why: the frozen contract (06b) requires a non-empty `description`, task 05's note says task 27 must ask for one, but the LOCKED board shows a title-only dialog ("Description et couverture viendront après"). Board and spec goal win; the title is a valid placeholder. The API has no per-status counts (tabs) and no mean-progress per course (board 8's bar), see the 18 entry.
- Assumed: a draft's description is edited in the builder settings (task 28) before publish.
- Undo: add a Textarea to `features/admin/NewCourseDialog.tsx` and change `newCourseBody` in `new-course-logic.ts`.

### 28 · Board parts owned by tasks 29 and 30 are not built yet
- What: the builder shows every video with its status pill and duration, but not the upload bar, the failure reason, "Renvoyer le fichier", the "Vidéos (glisser des MP4)" / "+ Quiz" buttons or the quiz "Modifier" link. The settings drawer shows the cover preview (image or generated gradient) but no upload control.
- Why: task 28 says "cover (upload from task 29's hook)", but that hook does not exist yet; task 29 owns uploads, its states and "Cover upload in the settings drawer reuses the hook"; task 30 owns the quiz drawer. Buttons that do nothing would be worse.
- Assumed: 29 adds the upload pieces in `VideoRow` / the chapter card and the cover upload in `SettingsDrawer`; 30 adds "+ Quiz" and "Modifier".
- Undo: nothing to undo; tasks 29 and 30 plug into `features/builder/BuilderTree.tsx` and `SettingsDrawer.tsx`.

### 28 · Builder choices the board leaves open
- What: (1) publish blockers are computed in the browser with the API's rule, so "Publier" is disabled with "N points à régler avant" before any click (P-04); a server `course_not_publishable` still shows a toast and reloads the tree. (2) "+ Chapitre" creates "Nouveau chapitre" and opens its inline rename. (3) A video is renamed and deleted from its "…" menu (the board draws no pencil on video rows). (4) The archive confirm says "Les inscrits peuvent la terminer…" without the number (the course tree has no enrolment count). (5) On `course_not_found` the builder offers "Retour aux formations" (the shared action would send an admin to the learner catalogue). (6) Empty course: amber line "Publication possible dès qu'il y a au moins une vidéo prête." and "Commencez par un chapitre" (board 9 frame 2).
- Why: least code that matches boards 9, 10 and 14 and the API rules.
- Assumed: nobody needs the learner count in the archive dialog.
- Undo: `features/builder/builder-logic.ts` (`publishBlockers`, `publishHint`), `BuilderTree.tsx` (`addChapter`, video menu), `StatusMenu.tsx` (dialog text), `routes/admin/builder.tsx` (404 view).

### 29 · Upload choices the board and spec leave open
- What: (1) the cover is saved on the course (PATCH `coverKey`) as soon as its upload ends, with a toast "Couverture mise à jour"; "Annuler" in the drawer does not undo it. (2) A video in `uploading` with no upload running in this tab (page closed mid-way) shows "Envoi interrompu" + "Renvoyer le fichier". (3) One video upload at a time in the builder: a drop while one runs shows "Un envoi est déjà en cours"; a drop of several files shows "Un seul fichier à la fois" (multi-file is cut). (4) A non-2xx answer from storage on the PUT is shown with the `upload_missing` message ("Renvoyez le fichier"); a network failure with `network_error`. (5) The worker's English `failureReason` strings are translated in the web (`failureText`), unknown ones → "Le traitement a échoué". (6) ESLint bans `XMLHttpRequest` in `routes/**` and `features/**`, so XHR lives only in `api/useUpload.ts` (spec acceptance test). (7) Time left: "quelques secondes restantes" under 1 min, then "N min restante(s)"; nothing before 1 s of upload.
- Why: least code that matches board 10 (bar, "Renvoyer le fichier", cover box with %) and FR-ADM-5; the contract's PATCH takes `coverKey` alone, so the cover needs no draft or local preview.
- Assumed: an admin expects the new cover to stay once it is shown.
- Undo: `features/builder/use-uploads.ts` (`useCoverUpload`, `start`), `UploadParts.tsx` (`ResendFile`), `upload-rules.ts` (`failureText`, `uploadLine`), `api/useUpload.ts` (`putFile`), `eslint.config.js`.


### 30 · Quiz drawer choices the board and spec leave open
- What: (1) The title is "facultatif" on board 11 but the API needs one: an empty title is saved as "Quiz à m:ss" (in-video) or "Quiz de fin de chapitre"; that default is the field's placeholder. (2) The moment must be from 0:01 to the last whole second before the end (board: "entre 0:01 et 5:11"), so the UI refuses 0:00 although the API accepts it. (3) A quiz needs at least one question to be saved ("Ajoutez au moins une question."): the API allows an empty quiz, but a learner could never submit it (17 entry). (4) Two ways in: "Ajouter un quiz" in a video's "…" menu (A8, disabled until the video is ready, no tooltip) and the chapter's "+ Quiz" button (board 10). The chapter button starts on "Fin de chapitre" when the slot is free, else on the first ready video. A "Vidéo" select (not on the board) shows when the chapter has 2+ ready videos, so an in-video quiz opened from the chapter can pick its video. (5) The A10 note uses the course stats (`quizzes[].attempted`, learners who answered the quiz): the contract has no per-question count, so the note shows on every saved question of a quiz with attempts. (6) Board 11's end-quiz frame draws questions as one-line summaries; they are the same editable cards as the in-video frame (one editor). (7) Save = several API calls in order (quiz, deleted questions, edited, new, then `question-order` only when the order differs from the server's). If one fails, what was saved stays saved and "Enregistrer" goes on from there (no duplicate quiz). `at_second_out_of_range` and `validation_failed` on `atSecond`/`videoId`/`title` show under the field; a refused question shows on its card; other codes (`video_not_ready`, `chapter_end_quiz_exists`, `limit_reached`, …) are toasts from the shared map. (8) Delete = "Supprimer le quiz…" at the bottom of the drawer (the board has no place for it), then a confirm that says attempts are kept. (9) The scrub bar is a native range input ("Position dans la vidéo"; no play button, as on the board); the board's "Moment du quiz" name went to the editable m:ss field. (10) `Drawer` got a `wide` prop (600 px, board 11); other drawers are unchanged.
- Why: least code that matches boards 10 and 11, A8–A10, P-06 and the frozen contract.
- Assumed: a quiz at 0:00 or with no question is a mistake, not a need.
- Undo: rules in `apps/web/src/features/builder/quiz-form.ts` (`atSecondRange`, `quizIssues`, `quizTitle`, `newQuizDraft`, `historyNote`), save order in `use-quiz-save.ts` / `saveSteps`, UI in `QuizDrawer.tsx` (video select, delete button) and `BuilderTree.tsx` (entry points).

### 31 · Stats KPIs derived from the available data
- What: the 4 KPI tiles are Inscrits, Chapitres terminés (mean of chapter rates), Réussite aux quiz (passed / attempted, all quizzes), Vidéos démarrées. Quiz cards show title, pass bar and most-missed question (with its % of correct answers) but no "requis · seuil"; video charts have no duration.
- Why: the stats route (locked contract) has no active 7 d, certificates, threshold or duration; adding them means a contract change, out of scope for a web task.
- Assumed: Mehdi prefers honest numbers from the existing route over a contract change tonight.
- Undo: add the fields to the stats route (task 18 module + contract, `pnpm gen`) then swap `kpis()` in `features/stats/stats-logic.ts` and the quiz/video labels in `StatsBlocks.tsx`.


### 32 · Learners list and detail choices the contract and board leave open
- What: (1) The list route has no certificate field, so the "Certificat" column shows "Éligible" at 100 % progress and "–" otherwise (not "Délivré"); the detail header shows the real `certificateCode` or "pas encore". (2) The list opens sorted by progress, biggest first (as board 13), while the API default is last activity; a new column starts descending, same column flips. (3) The detail has no quiz total, so "Quiz 2 / 5 réussis" uses the quiz count of the course tree (`adminGetCourse`, shared cache) and falls back to "N réussis"; the chapter number before a video title and "requis · seuil 70 %" under a quiz group also come from that tree and are left out if it fails. (4) "Inscrite le" is written "Inscription" (no gender known). (5) "Best" attempt = highest score, the earliest one on a tie. (6) A question with no selected option shows "Sans réponse". (7) Progress bars in the table and detail use a small local `InlineBar` (bar and % on one line, as the board), not the shared `ProgressBar` which prints a label above.
- Why: least code that matches board 13 with the frozen contract (no contract change in a web task).
- Assumed: Mehdi prefers honest labels over a wrong "Délivré".
- Undo: add `certificateCode` to the list route (stats module + contract, `pnpm gen`), then change the certificate cell in `routes/admin/learners.tsx` and `isEligible` in `features/learners/learners-logic.ts`; default sort in `DEFAULT_SORT`.

### 34 · E2E stack, single journey test and axe fixes
- What: (1) `learner.spec.ts` brings up its own compose project `univerwin-e2e` (ports 18280 web, 19280/19281 MinIO) with `down --volumes` before and after, so each run starts from a fresh seed. (2) The journey, the keyboard-only quiz and the axe checks are one `@critical` test with steps, not three tests. (3) Axe found 3 serious issues on the lesson page; fixed in app code outside the spec's "Touches" (`LessonOutline.tsx` duration colour slate-500 → slate-600; `AccountMenu.tsx` aria-label "LC, Mon compte"; `SpeedMenu.tsx` aria-label "Vitesse 1×"). (4) Axe fails on `serious`/`critical` only, as the acceptance test says. (5) Ran `docker builder prune -f` (9.7 GB unused build cache) because the Docker disk was full; no image, container or volume removed. (6) CI runs (green 3 times in CI, H.264 on Linux) not checked: needs a push.
- Why: the seed skips when already seeded, so a reused stack would have Lina already enrolled; only Lina is a fresh learner for a course with an in-video quiz (33 entry), so one learner = one journey; the acceptance test asks zero serious/critical violations, which needs the app fixes.
- Assumed: Mehdi accepts that `pnpm test:e2e` needs Docker and builds the images (CI already has Docker); he prefers the names "LC, Mon compte" / "Vitesse 1×" (visible text first, WCAG 2.5.3).
- Undo: change ports/project at the top of `apps/web/e2e/learner.spec.ts`; split the steps into tests only after adding a second fresh learner to `apps/api/src/seed/story.ts`; the aria-labels are one line each in the three files above.


### 34 · H.264 spike kept (loop forbids deleting a test file)
- What: the spec says "Remove the H.264 spike from task 03", but the 1st session that deleted `apps/web/e2e/h264.spec.ts` was failed and undone by loop.sh ("a test file was deleted"), and the session prompt says "Never skip, delete or weaken a test". This session cherry-picked the 1st session's 3 good commits (e2e, axe fixes, axe check) and kept the spike and its CI step; only the CI comment changed.
- Why: the loop rule and the session prompt win over the spec line; keeping a passing extra test is the safe side.
- Assumed: Mehdi removes the spike by hand once he has seen the learner e2e green in CI on Linux.
- Undo: `git rm apps/web/e2e/h264.spec.ts` and delete the last step (`playwright test e2e/h264.spec.ts`) and its comment in `.github/workflows/ci.yml`; or `git cherry-pick 6bba49d`.

### 35 · Deliverable docs completed from existing drafts
- What: Kept the existing drafts and completed them; STORY.md "what comes next" lists outbox, resumable uploads, stats cache, PDF certificates; DECISIONS has 19 rows; added a doc link and length test.
- Why: The spec says curate from ASSUMPTIONS and keep each file to one page.
- Assumed: STORY says little about the agent-driven build (only "small task specs, built one at a time"); the draft note asking Mehdi was removed.
- Undo: Edit STORY.md section 2 to say more about Claude Code; the test only checks word limits and links.
