# 04 · Product decisions (flows, screens, UX behaviours) · LOCKED (2026-12-08)

Builds on locked requirements and ASSUMPTIONS (A-xx, D-xx are not repeated). New decisions are P-xx and are logged in ASSUMPTIONS.md.

## Key flows

**Admin builds a course (target: a full course in a few minutes)**
Courses → "Nouvelle formation" (title, description, cover) → lands in the **course builder** → add chapter → drop MP4s into the chapter (upload bars inline, status badge) → add quiz (in-video from the preview, or end of chapter) → "Publier" (disabled with the list of blockers until every video is ready).

**Learner learns**
Login → Catalogue → Course page (outline, progress, one main button "Commencer" / "Continuer") → enrol on first click → Lesson (player + outline beside it) → video pauses at a quiz, overlay opens → submit → feedback → "Continuer la vidéo" → … → end-of-chapter quiz → course done → "Certificat en préparation" → certificate link → public page with the code.

## Screens (11)

| Area | Screen | Route |
|---|---|---|
| Public | Login | `/login` |
| Public | Certificate check (form + result) | `/certificates/:code?` |
| Learner | Catalogue | `/` |
| Learner | Course page | `/courses/:id` |
| Learner | Lesson (player / quiz) | `/courses/:id/videos/:videoId` |
| Learner | My progress | `/me` |
| Admin | Courses + list stats | `/admin` |
| Admin | Course builder (content, quizzes, publish) | `/admin/courses/:id` |
| Admin | Course stats | `/admin/courses/:id/stats` |
| Admin | Course learners | `/admin/courses/:id/learners` |
| Admin | Learner detail | `/admin/courses/:id/learners/:userId` |

## UX behaviours (P-xx)
See ASSUMPTIONS.md, section "Product (step 4)".
