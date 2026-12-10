# User guide: details

Annex of the [user guide one-pager](../one-pagers/user-guide.md). Each section goes one step deeper. Screens per route, states and tests: [UI spec for agents](../for-ai/ui-spec.md).

## Builder in detail

The whole course is on one page: `/admin/courses/:id`.

| Step | What to know |
|---|---|
| New course | The dialog asks only the title. The description starts equal to the title; change it in the settings |
| Cover image | JPG, PNG or WebP, 5 MB max. It is saved as soon as its upload ends |
| Video file | MP4 only, 500 MB max. Both are checked in the browser before anything is sent. One upload at a time: drop a second file and you see **Un seul fichier à la fois** |
| Upload | The file goes from the browser straight to storage (MinIO), not through the API. Then a job reads the duration. Status: `uploading → processing → ready` or `failed` |
| Failed video | The row shows why (for example **Fichier illisible (pas une vidéo H.264)**, **Vidéo sans durée lisible**, **Envoi interrompu**) and a button **Renvoyer le fichier** |
| Reorder | Drag with the mouse, or focus a handle and use the keyboard. Learners see the new order |
| Publish blockers | Shown before you click: **Publication possible quand tout est prêt · N points**. Each point names the chapter or video to fix |

![Upload in progress](../for-ai/design/screens/29-builder-upload-desktop.png)

## Quiz drawer in detail

![Quiz drawer, in-video placement](../for-ai/design/screens/30-quiz-drawer-desktop.png)

| Field | Rule |
|---|---|
| **Titre (facultatif)** | Optional. Left empty, a short default title is saved |
| **Vidéo** (in-video only) | A video of the same chapter that is `ready` |
| Moment (in-video only) | From 0:01 to the last whole second of the video. Scrub, then **Placer le quiz ici**; the time stays editable as `m:ss`. Two quizzes cannot sit at the same second of one video |
| End of chapter | At most one per chapter: **Ce chapitre a déjà un quiz de fin.** |
| **Seuil de réussite** | 0 to 100 %, steps of 5 %, 70 % by default |
| **Requis pour le certificat** | On by default. Off: the quiz is practice and does not block the certificate |
| Questions | At least one question; each has at least 2 options and at least 1 right answer (**Bonne réponse**) |

Scoring is all or nothing per question: the learner must tick exactly the right options. Each attempt keeps a frozen copy (snapshot) of the quiz, so a later edit or delete never changes old results.

## Admin screens in detail

| Screen | Where | What you see |
|---|---|---|
| Dashboard | `/admin` | 4 numbers (KPIs) and the course table. Tabs: **Toutes**, **Publiées**, **Brouillons**, **Archivées** |
| Statistiques | `/admin/courses/:id/stats` | 4 tiles (enrolled, chapters done, quiz pass rate, videos started), chapter bars, one card per quiz with the most-missed question, drop-off chart per video (10 % steps). Empty course: **Pas encore de données** |
| Apprenants | `/admin/courses/:id/learners` | Sort by name, progress or last activity. Columns: progress, quizzes, average score, last activity, certificate (**Éligible** at 100 %). More rows with **Charger plus** |
| Learner detail | `/admin/courses/:id/learners/:userId` | Each video with its progress; each quiz attempt with score and the answers given |

Statistics count only live content and are computed when you open the page. Formulas: [Statistics in detail](design-details.md#statistics).

## Learner in detail

| Topic | What happens |
|---|---|
| Who sees a course | Draft: nobody but admins. Published: everyone. Archived: only learners already enrolled |
| Enrolling | Clicking twice still gives one enrolment |
| Saving progress | The player reports about every 15 s, on pause and at the end. Offline, reports wait in a queue (**Hors ligne, progression en attente**) and are sent again in order |
| No skipping | The server credits at most 2× real time between two reports. Jumping ahead shows **Avance limitée à la partie déjà vue** |
| Speeds | 1×, 1.25×, 1.5×, 2× |
| In-video quiz | The submit button waits until every question has an answer. After submit: **Réussi · 80 %** or **Pas encore réussi**, and right/wrong per question. **Continuer la vidéo** goes on; **Réessayer** starts a new attempt |
| End-of-chapter quiz | Locked until the chapter's videos are done: **Terminez les vidéos du chapitre pour débloquer ce quiz.** |
| Course % | (videos done + required quizzes passed) / (videos + required quizzes), rounded down |
| Keyboard | Player and quiz work with the keyboard alone; focus goes into the quiz and back to the player |

How the server checks each report: [Anti-skip rules](design-details.md#anti-skip-rules).

## Certificate in detail

- **When:** the course reaches 100 %: every video done and every **required** quiz passed. Practice quizzes do not count.
- **How:** a background job creates it. Running the job twice still gives one certificate.
- **Code:** 12 random characters (base32), not a counter, so codes cannot be guessed in order. A badly shaped code is refused before any request.
- **Public page:** `/certificates/:code`. Valid code: **Certificat valide** with name, course and date, plus **Imprimer** and **Copier le lien de vérification**. Unknown code: **Code inconnu**. The email is never shown.

![Public certificate page](../for-ai/design/screens/26-certificate-desktop.png)
