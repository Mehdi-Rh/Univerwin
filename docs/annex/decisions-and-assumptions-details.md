# Decisions and assumptions: details

Annex of the [decisions and assumptions one-pager](../one-pagers/decisions-and-assumptions.md). Every decision has an ID; the code cites the same IDs in comments.

## Statistics definitions

| ID | Decision | Reason | Alternative rejected | Consequence |
|---|---|---|---|---|
| D-01 | **Active learners (7 days)** = enrolled learners with a progress report or quiz attempt on the course in the last 7 days (rolling) | These are the only learning signals we record; logins need extra tracking and show presence, not learning | Logins or page views; calendar week | Read from one indexed column, `enrollments.last_activity_at` |
| D-02 | **Completion rate** = completed enrolments / all enrolments | The honest funnel number; reuses the brief's definition of "completed" | Divide by "started" enrolments | Idle enrolments lower the rate, on purpose |
| D-03 | **Average quiz score** = mean of each learner's **best** score per quiz | The brief says the best score counts; retakes must not lower it | Mean of all attempts | 20 retakes still count once |
| A-14 | **Course progress %** = (completed videos + passed required quizzes) / (videos + required quizzes), live and ready items only | One formula for the learner and the admin | None recorded | Progress can go down when new content is added |
| A-16 | **Quiz pass rate** = learners who passed at least once / learners who tried | None recorded | None recorded | – |
| A-17 | **Most-missed question** = lowest share of correct answers, from the snapshots | Shows the questions learners really saw | None recorded | Ties go to the first question |
| A-18 | **Drop-off** = each learner's furthest credited point / video length, in 10 % buckets | Brief asks for a drop-off view | None recorded | Only learners who started the video count |
| A-20 | Stats are plain SQL at read time, no cache | Small data; staleness is allowed but not needed yet | Cache, materialised views | Next step if data grows |

## Learning rules

| ID | Decision | Reason | Alternative rejected | Consequence |
|---|---|---|---|---|
| A-30 | **Credit** = min(position − credited, 2 × server time since the last report) | The brief: the server never trusts the position; 2× allowance | Trust the browser; store watched seconds as a bitmap | A paused learner who jumps can gain up to 2× the pause, never more |
| A-31 | A report that is not newer (`clientSeq`) is ignored | Duplicates and late reports must not corrupt progress | A per-tab counter (breaks after a reload) | `clientSeq` is the browser clock in ms |
| D-05 | **Free navigation** between videos; anti-skip only inside a video; chapter quiz opens after the chapter's last video | The brief asks for anti-skip inside a video, not for locked order | Lock videos in order | Completion still needs every video |
| D-06 | **Multi-answer scoring**: all-or-nothing per question; score = right questions / questions | Partial credit needs a weighting the brief does not give | Partial credit per option | Feedback per question is simply right or wrong |
| A-24 | After an in-video quiz is submitted once, the learner may play past it, pass or fail | The brief: submit, passing not required | None recorded | Best score counts; retakes any time |
| P-13 | Free seeking inside a video once it is validated (90 %) | Anti-skip only matters until validation | None recorded | Credit does not change |
| P-07 | Speeds 1×, 1.25×, 1.5×, 2× only | The server credits at most 2× real time | Faster speeds | Faster play would look like lost progress |
| A-09 | Learners always see checkboxes, never the number of right answers | The count would leak part of the answer | None recorded | Same look for every question |
| A-25 | After submit: score, pass/fail, right/wrong per question; never the right options | The brief; keeps retakes meaningful | Show the right options | – |

## Content and lifecycle

| ID | Decision | Reason | Alternative rejected | Consequence |
|---|---|---|---|---|
| A-04 | Course states: draft → published → archived, and archived → published; never back to draft | Learners may already be enrolled | Back to draft | – |
| D-04 | **Archived course**: hidden from the catalogue, no new enrolment; enrolled learners keep access and can get the certificate | Retire content without breaking promises to learners | Cut enrolled learners off | Draft stays the only state hidden from learners |
| A-05 | A new video in a published course stays hidden and out of progress until it is `ready` | Protects learners without freezing the course | Freeze published courses | – |
| A-13 | **Soft delete**: deleting hides the children; progress and attempts are kept; deleted items stop counting | The brief protects history | Cascade deletes; a restore screen | No restore screen |
| A-11 | Changing a quiz later: past attempts keep their result; certificates are never revoked | A learner's result must not change after the fact | Re-score past attempts | – |
| A-12 | Each attempt stores a **snapshot** of questions, options, right answers, given answers, score and times | The brief protects history | None recorded | Stats and the learner detail read the snapshot |
| A-08 | A question needs at least 2 options and 1 right answer | Otherwise it cannot be answered | Allow zero right answers | Checked in the service |
| A-10 | MP4 only, up to 500 MB; a `ready` video's file cannot be replaced | Replacing a file breaks credited progress and quiz seconds | Replace the file | Delete and recreate instead |

## Product choices

| ID | Decision | Reason | Alternative rejected | Consequence |
|---|---|---|---|---|
| A-26 | **Certificate**: one per learner and course; printable HTML page, no PDF; 12-character random code | Not guessable; public page shows name, course, date only | PDF certificate | – |
| P-14 | "Mes formations" is the learner home (the brief's "Ma progression") | One place shows progress and the next action | A separate dashboard | – |
| P-02 | The upload bar uses XHR (the browser's older request API) in one upload hook | `fetch` cannot report upload progress; the upload goes to MinIO, not our API | `fetch` without progress | A lint rule bans XHR everywhere else |
| LD-13 | Course stats tiles: enrolled, chapters done, quiz pass rate, videos started | The stats route has no certificate count; no new route was added | Change the contract late | Learners list shows "Éligible", not "Délivré", for certificates |
| D-07 | **No transactional outbox** (the brief's bonus) | First item cut; idempotent jobs already make retries safe | Build the outbox | A lost certificate job is queued again from "Mes formations"; a lost video check is not retried by the builder: the admin deletes the video and adds it again |

## Assumptions

| ID | Assumption | If it is wrong |
|---|---|---|
| AS-1 | Accounts come only from the seed (the brief: no sign-up) | Add sign-up and password reset |
| AS-2 | The UI is in French; code, routes and database are in English (the brief allows it) | Add translations (out of scope in the brief) |
| AS-3 | Data stays small, so stats need no cache (A-20) | Add a cache or materialised views (A-20) |
| AS-4 | The demo runs on one machine without HTTPS | Set `COOKIE_SECURE=true` behind HTTPS |
