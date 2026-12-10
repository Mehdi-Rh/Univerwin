# Spec gaps and decisions

The brief leaves some points open. Rather than block on them, I took a decision for each, chosen to stay faithful to the brief's intent. Each one is easy to change if you see it differently. The how and why of the rules are in [DESIGN.md](../../DESIGN.md).

| Gap in the brief | Decision | Why |
|---|---|---|
| "Active learners over 7 days" is not defined | Enrolled learners with a progress report or quiz attempt in the last 7 days (rolling) | These are the only learning signals recorded; logins would need extra tracking |
| "Completion rate" denominator | Completed enrolments / all enrolments | Honest funnel number; "started only" would hide learners who never began |
| "Average quiz score" | Mean over (learner, quiz) pairs of each learner's best score | The brief says the best score counts; retakes must not lower it |
| What happens to an archived course | Hidden from the catalogue, no new enrolment; enrolled learners keep access and can get the certificate | Retire content without breaking promises to people mid-course |
| Order of videos and chapters | Free navigation; anti-skip only inside a video; the chapter quiz opens after its last video | The brief asks for no locking; completion still needs every video |
| Multi-answer scoring | All-or-nothing per question; score = correct questions / questions | Partial credit needs a weighting the brief doesn't give |
| Transactional outbox (bonus) | Not built; jobs are queued after the commit and are safe to run twice, and a missing certificate is queued again when the learner opens "Mes formations" | It is the first cut; idempotent jobs already make retries safe |
| Course lifecycle | draft → published → archived, and archived → published; never back to draft | Learners may already be enrolled |
| Publishing with new content | A new video stays hidden and out of progress until it is `ready` | Protects learners without freezing the course |
| Soft delete | Deleting hides the children; progress and attempts are kept | The brief protects history; deleted items stop counting in progress |
| Editing a quiz later | Past attempts keep their snapshot and result; issued certificates are never revoked | A learner's result must not change after the fact |
| Which answers learners see | Checkboxes only, no count of correct answers; after submit, right or wrong per question, never the correct option | The count or the key would leak the answer |
| Upload limits | MP4 up to 500 MB; a `ready` video's file can't be replaced | Replacing a file would break credited progress and quiz seconds |
| Upload progress vs "no hand-written fetch" | Upload bar uses XHR progress events in one upload hook | The rule covers API data; the upload goes straight to MinIO, and fetch can't report upload progress |
| Playback speed | Speeds up to 2× only | The server credits at most 2× real time; faster would look like lost progress |
| Seeking in a finished video | Free seeking once the video is validated (90 %) | Anti-skip only matters until validation; credit does not change |
| Certificate format | One per learner and course; printable HTML page, no PDF; 12-character random code | Not guessable; the public page shows name, course and date only |
| Where "Ma progression" lives | "Mes formations" is the learner home | One place shows progress and the next action |
| Stats KPIs on the admin screen | Four KPIs derived from existing data (enrolled, chapters done, quiz pass rate, videos started) | The stats route has no certificate count; no new route was added |
