# 06d · UI mockup plan (built in small chunks)

Rule: **one chunk at a time**. Build it, Mehdi reviews, fix, lock, then the next. Each chunk is one canvas board (or two tightly linked ones) in the same mockup, using the locked tokens of 06c.

| # | Chunk | Contents | States shown |
|---|---|---|---|
| 0 | **Foundations** | Colours, type scale, buttons, inputs, pills, cards, progress bar/ring, focus ring, learner header with account menu (logout), admin sidebar | – |
| 1 | Login | Email + password card, error message | error, loading |
| 2 | **Mes formations** (learner home) | "Reprendre" card for the last course, then En cours / Terminées with % and next action | empty (link to catalogue) |
| 3 | Catalogue | Published courses grid, "Inscrit" badge + progress on enrolled ones, "Charger plus" | empty, loading skeleton |
| 4 | Course page | Hero, main button, what's left, chapters outline, locked quiz | not enrolled / in progress / completed + certificate / archived (enrolled) |
| 5 | **Lesson** (clickable) | Player, reachable zone, quiz markers, side outline, in-video quiz overlay → feedback, **end-of-chapter quiz** shown in place of the player after the last video | quiz passed / failed, offline pill, "Vidéo validée" toast |
| 6 | Lesson on mobile (375 px) | Outline under the video, quiz as full-screen sheet | – |
| 7 | Certificate | Certificate card + print; public check form | valid / unknown code |
| 8 | **Admin home** | 4 global KPIs (learners, active 7 d, avg completion, avg score) + course table with status tabs | empty (first course CTA) |
| 9 | New course | "Nouvelle formation" (title only) → empty builder (no chapters, "+ Chapitre" call to action) | – |
| 10 | Builder, filled | Chapters/videos with drag handles and inline rename, upload bar, failed upload, publish blockers, status menu (publish / archive / delete), published-course banner, **course settings drawer** (title, description, cover) | uploading / processing / ready / failed |
| 11 | Quiz drawer | In-video placement from preview, end-of-chapter option, pass score, required, questions/options | validation messages |
| 12 | Course stats | KPIs with counts, chapter completion, quiz pass rate + most-missed, drop-off chart | no data yet |
| 13 | Learners | Sortable list ("3 / 4 quiz réussis") + learner detail with attempts | empty |
| 14 | Shared states | Skeletons, error state with retry, toasts, confirm dialog, session expired | – |

Learner chunks 2–4 are each checked at 375 px as well (NFR-UX-3).

Order: 0 first (everything reuses it), then the learner path 2 → 3 → 4 → 5, then admin 8 → 9 → 10 → 11, then the rest.

## Review (2026-12-08): requirement → chunk

| Requirement | Chunk |
|---|---|
| FR-AUTH-1 login · AUTH-2 logout | 1 · 0 (account menu) |
| FR-ADM-1 course create / edit / delete, cover | 9 · 10 (settings drawer, status menu) |
| FR-ADM-2 publish / archive, publish gate | 10 |
| FR-ADM-3/4 chapters and videos CRUD + drag reorder | 9 · 10 |
| FR-ADM-5 upload with progress, 4 states | 10 |
| FR-ADM-6/7/8 quizzes (both placements, preview placement), questions | 11 |
| FR-ADM-9 protected history · ADM-10 soft delete | 11 (note) · 14 (confirm dialog) |
| FR-STAT-1 course list stats | 8 |
| FR-STAT-2 course detail stats | 12 |
| FR-STAT-3/4 learners list, learner detail | 13 |
| FR-LRN-1 catalogue | 3 |
| FR-LRN-2/3 course page, enrol | 4 |
| FR-LRN-4…8 player, resume, anti-skip, in-video and end-of-chapter quiz | 5 · 6 |
| FR-LRN-9 feedback per question | 5 |
| FR-LRN-11 my progress | 2 |
| FR-LRN-12 certificate · FR-PUB-1 public check | 4 · 7 |
| NFR-UX-2 states · UX-3 mobile · EDU-6 accessibility | every chunk + 14 · 6 + 375 px checks · 0 (focus) |

**Fixed in this review:** end-of-chapter quiz had no screen (now in 5); course edit / cover / delete had no screen (settings drawer + status menu in 10); logout had no place (account menu in 0); archived course state added to 4; mobile checks added for learner chunks.

**Out-of-scope check:** no panel outside the brief. Two items go beyond the brief's words and are approved decisions: admin home KPIs (P-15) and Mes formations as learner home (P-14, it *is* §4.7). Not drawn on purpose: search, notifications, profile/settings, sign-up, forum, any dashboard beyond those two.
