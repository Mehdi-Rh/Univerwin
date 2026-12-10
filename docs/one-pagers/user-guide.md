# User guide

**In short:** how to use the app. An admin builds a course on one page (chapters, videos, quizzes), publishes it and follows the learners in the statistics. A learner enrols, watches, answers quizzes and gets a certificate that anyone can check. The app is in French; **bold** words are the exact labels on screen.

Run `docker compose up --build`, open http://localhost:8080 and log in with a [seed account](../../README.md#seed-accounts). An admin lands on `/admin`, a learner on `/`.

## Admin: build a course

![Course builder](../for-ai/design/screens/28-builder-desktop.png)

1. **Create.** On the dashboard, click **Nouvelle formation** and type a title. The course starts as a draft: learners cannot see it.
2. **Settings.** Click **Paramètres : description, couverture** to set the title, description and cover image.
3. **Chapters.** Click **Nouveau chapitre**.
4. **Videos.** Drop one MP4 file (500 MB max) on the chapter's zone **Vidéos (glisser des MP4)**. A bar shows the upload; the video becomes `ready` when the server has read its duration.
5. **Order.** Drag the handles to move chapters and videos, with the mouse or the keyboard. A video can move to another chapter; its quizzes go with it.
6. **Quizzes.** Click **Ajouter un quiz** (next section).
7. **Publish.** In the status menu, click **Publier**. The page lists what blocks publishing before you click: an empty chapter, or a video that is not `ready`.

Details: [Builder in detail](../annex/user-guide-details.md#builder-in-detail).

## Admin: add a quiz

A drawer opens. Choose the **Placement**:
- **Pendant la vidéo** (during the video): scrub the preview, then click **Placer le quiz ici**. The video will stop there for the learner.
- **Fin de chapitre** (end of chapter): offered after the chapter's last video. One per chapter.

Then set the **Seuil de réussite** (pass score, 70 % by default), **Requis pour le certificat** (on by default) and the questions: at least 2 options and at least 1 right answer each; several right answers are allowed. Click **Enregistrer**.

Editing a question later never changes past attempts. Details: [Quiz drawer in detail](../annex/user-guide-details.md#quiz-drawer-in-detail).

## Admin: course life

| State | Who sees it | Next action in the status menu |
|---|---|---|
| Draft | Admins only | **Publier** |
| Published | Everyone, in the catalogue | **Archiver**: out of the catalogue, enrolled learners can still finish |
| Archived | Admins and enrolled learners | **Republier** |

Deleting a course, chapter, video, quiz or question hides it. Learners' progress and attempts are always kept.

## Admin: follow the learners

![Course statistics](../for-ai/design/screens/31-stats-desktop.png)

- **Dashboard:** per course, enrolled learners, active in the last 7 days, completion rate, average quiz score.
- **Statistiques:** completion per chapter; per quiz, pass rate and most-missed question; per video, where learners stop watching.
- **Apprenants:** a table sorted by progress; click a learner to see their videos and each quiz attempt with the answers given.

How each number is computed: [Statistics](../../DESIGN.md#statistics). Screens: [Admin screens in detail](../annex/user-guide-details.md#admin-screens-in-detail).

## Learner: follow a course

![Lesson with the video player](../for-ai/design/screens/24-lesson-desktop.png)

1. **Find.** Open the **Catalogue** and pick a course. The outline is visible before you enrol.
2. **Enrol.** Click **S'inscrire et commencer**. The first video opens.
3. **Watch.** The player starts where you stopped. You can go back, but not past the furthest point you reached.
4. **Answer.** At an in-video quiz the video stops. Submit to go on; passing is not needed. Retry as often as you like; the best score counts. Right answers are never shown.
5. **Finish.** A video is done at 90 % of its length; after that you can jump anywhere in it.
6. **Track.** **Mes formations** (home) shows each course, its % and a button for the next step.

Details: [Learner in detail](../annex/user-guide-details.md#learner-in-detail).

## Certificate

When every video is done and every required quiz is passed, a background job creates the certificate. **Mes formations** shows **Certificat en préparation**, then **Voir mon certificat**. Anyone can check a code at `/certificates`, without an account: it shows name, course and date, never the email. Details: [Certificate in detail](../annex/user-guide-details.md#certificate-in-detail).

## Try it in two minutes

| Goal | Log in as | Do |
|---|---|---|
| Build and publish | Amel (admin) | Open the draft "Git au quotidien", add a quiz, publish |
| Start fresh | Lina (learner) | Open "Sécurité des données", enrol, watch until the quiz |
| See a certificate | Yacine (learner) | **Mes formations** → **Voir mon certificat** |
| Read statistics | Amel (admin) | "Python débutant" → **Statistiques**, then **Apprenants** |
