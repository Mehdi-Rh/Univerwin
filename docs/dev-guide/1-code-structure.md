# Code structure: a simple guide

This page shows where the code is and what each part does.

**How to use this page:**
- On your first day, read only **parts 1, 2 and 7**. They take about 10 minutes.
- The other parts are for later. Read one when you work on that part of the code.
- Do not know a word? Look in **part 8** (word list).

| Part | Subject |
|---|---|
| 1 | The project in 5 points |
| 2 | The folders |
| 3 | The contract (the list of API addresses) |
| 4 | The API (server) |
| 5 | The database |
| 6 | The website |
| 7 | Add a new feature, step by step |
| 8 | Word list |

To run the project, read [the second guide](2-run-and-edit.md).

## 1. The project in 5 points

1. The **web app** is the website. It is made with React.
2. The **API** is the server. It is made with NestJS. It checks the rules and saves the data.
3. The **worker** uses the same code as the API. It does slow tasks in the background (for example, it makes certificates).
4. The **contract** is a list of all the API addresses. It is written in TypeSpec. A command (`pnpm gen`) makes code from it for the web app and for the API.
5. The data is saved in 3 places:
   - **Postgres**: the database (users, courses, progress...).
   - **Valkey**: login sessions and the list of background tasks.
   - **MinIO**: the video files and images.

```
Browser (React)  ──►  nginx (port 8080)  ──►  API (NestJS)  ──►  Postgres
                                                 │
                                                 └──► Valkey (list of tasks) ──► worker
```

nginx is a small web server. It sends the website to the browser. It also passes API calls to the API.

## 2. The folders

| Folder | What is inside |
|---|---|
| `apps/api` | The server: the API and the worker |
| `apps/web` | The website |
| `packages/contracts` | The contract: the list of all API addresses |
| `db/migrations` | SQL files. They create the database tables |
| `seed/` | Demo videos for the demo data |
| `scripts/` | Small programs that check the project rules |
| `docs/` | The documentation |

## 3. The contract

Start here when you add a new API address.

Folder: `packages/contracts/src/`

| File | API addresses for |
|---|---|
| `auth.tsp` | Log in, log out, "who am I?" |
| `learner.tsp` | The learner: catalogue, course, enrol, video, progress, quiz |
| `admin-content.tsp` | The admin: create and change courses, chapters, videos, quizzes |
| `admin-stats.tsp` | The admin: statistics |
| `public.tsp` | Check a certificate. No login needed |
| `common.tsp` | Things used by all files: error codes, lists, IDs |

One example from `learner.tsp`:

```
@route("/v1/courses/{courseId}/enrollment")
@post
op enroll(@path courseId: Uuid): Enrollment | SessionErrors | NotFound | ...;
```

This means: "`POST /v1/courses/{courseId}/enrollment` enrols the learner in a course".

When you run `pnpm gen`, the computer writes 3 things for you:
- **zod schemas**: the API uses them to check that the data it receives is correct.
- **TypeScript types**: the shape of the data.
- **React hooks**: the website uses them to call the API.

These files are in `packages/contracts/generated/`. **Never change them by hand.** Change the `.tsp` file and run `pnpm gen` again.

## 4. The API (`apps/api/src`)

### The start files

| File | What it does |
|---|---|
| `main.ts` | Starts the API |
| `app.module.ts` | The list of all the API modules |
| `worker.ts` and `worker.module.ts` | Start the worker |
| `seed/` | Puts the demo data in the database |

### The 7 modules (`apps/api/src/modules/`)

A **module** is a folder for one subject.

| Module | What it does | Used by |
|---|---|---|
| `auth` | Log in, log out, sessions, permissions (who can do what) | Everyone |
| `content` | Create and change courses, chapters, videos, quizzes and questions. Publish a course | Admin |
| `media` | Gives links to upload and to watch videos. A background task reads the length of each video | Admin and worker |
| `learning` | Catalogue, course page, enrol, watch a video, save progress, "my courses" | Learner |
| `assessment` | Shows a quiz (without the correct answers). Gets the answers. Gives the score | Learner |
| `certificates` | Checks if a course is finished. Makes the certificate (background task). Public check of a certificate | Learner, worker, everyone |
| `stats` | Statistics for the admin. It only reads data. It never changes data | Admin |

### The files inside a module

All modules use the same kinds of files. Example: `modules/learning/`.

| Kind of file | Example | What it does |
|---|---|---|
| `*.module.ts` | `learning.module.ts` | Lists the controllers and services of the module |
| `*.controller.ts` | `enrollments.controller.ts` | Gets the HTTP request. Checks the permission and the data. Then calls the service. **Put no rules here** |
| `*.service.ts` | `enrollments.service.ts` | Does the real work: the rules and the SQL |
| `*.queries.ts` | `courses.queries.ts` | Long SQL queries. They are in their own file to keep the service short |
| `policies.ts` | `policies.ts` | Small rules, like "can this learner do this?". No database. Easy to test |
| Rule files | `progression.ts`, `scoring.ts`, `eligibility.ts` | The most important rules. No database |
| `*.spec.ts` | `policies.spec.ts` | A **unit test**: it tests one small piece. Fast. Does not need Docker |
| `*.int.spec.ts` | `enrollments.int.spec.ts` | An **integration test**: it tests a full API call with a real database. Needs Docker |

The SQL is written with **Kysely**. Kysely lets you write SQL in TypeScript, and it checks the table and column names for you.

### Example: what happens when a learner enrols

1. The browser sends `POST /v1/courses/123/enrollment`.
2. `auth.guard.ts` checks the login cookie and the permission.
3. `enrollments.controller.ts` gets the request (short version of the code):
   ```ts
   @Permission('write', 'Learning')        // only learners can do this
   @Post('courses/:courseId/enrollment')
   enroll(@CurrentSession() session, @Param(new ZodPipe(zLearnerEnrollPath)) path) {
     return this.enrollments.enroll(session.userId, path.courseId);
   }
   ```
   `ZodPipe` checks the data with the zod schema from the contract.
4. `enrollments.service.ts` checks the rule (`enrollmentRefusal` in `policies.ts`). Then it saves a new row in the `enrollments` table.
5. If something is wrong, the service writes `throw new AppError('course_not_found', 404)`. The API then sends a clear error in JSON to the browser.

### Permissions: who can do what

File: `modules/auth/abilities.ts`

The project has 2 roles. Each role can use some areas:

| Role | Areas |
|---|---|
| `learner` | `Session`, `Learning` |
| `admin` | `Session`, `Content`, `Stats` |

Above each controller method, write one of these:
- `@Permission('read', 'Learning')`, `@Permission('write', 'Content')`, and so on.
- `@Public()` if the address needs no login.

### Shared code (`apps/api/src/shared/`)

This code is used by all modules.

| Folder or file | What it does |
|---|---|
| `db/` | The database connection. `uuid.ts` gives `newId()` to make a new ID. `types.ts` has the table types: **it is made by `pnpm gen`, never change it** |
| `errors/` | `AppError` (the only error type) and the code that sends it as JSON |
| `validation/zod.pipe.ts` | Checks the data with the zod schemas |
| `pagination/cursor.ts` | Long lists in pages ("load more") |
| `idempotency/` | Makes sure that a double click counts only once |
| `live/live-content.ts` | Hides deleted content. (When you delete something, the row stays in the table, with a "deleted" mark) |
| `storage/storage.ts` | Talks to MinIO: links to upload and to read files |
| `clock.ts` | Gives the current time. Tests can change it |
| `valkey/` | The connection to Valkey |

### Background tasks (the worker)

| Task | Files | What it does |
|---|---|---|
| Check a video | `media/probe.queue.ts`, `probe.worker.ts`, `probe.processor.ts` | Reads the length of a new video with a tool called ffprobe |
| Make a certificate | `certificates/certificate.queue.ts`, `certificate.worker.ts`, `certificate.processor.ts` | Makes the certificate when the learner finishes a course |

- `*.queue.ts` adds a task to the list.
- `*.worker.ts` takes the tasks from the list.
- `*.processor.ts` does the real work of the task.

### Test helpers (`apps/api/test/`)

| File | What it does |
|---|---|
| `factories.ts` | Makes test data quickly: `f.user()`, `f.course()`, `f.enrollment(...)` |
| `matrix.ts` | A table with one row for each API address. It says who can call it: nobody logged in, a learner, or an admin. **Add a row for each new API address.** A test fails if a row is missing |
| `app.ts`, `db.ts`, `storage.ts` | Start a test API with a real database |

## 5. The database (`db/migrations/`)

| File | Tables |
|---|---|
| `..._users.sql` | `users` |
| `..._content.sql` | `courses`, `chapters`, `videos`, `quizzes`, `questions`, `options` |
| `..._learning.sql` | `enrollments`, `video_progress`, `quiz_attempts`, `certificates` |
| `..._set_updated_at.sql` | A helper. It changes the `updated_at` column when a row changes |

To change the database: **add a new SQL file**. Never change an old file. Then run `pnpm gen`.

## 6. The website (`apps/web/src`)

| Folder or file | What is inside |
|---|---|
| `main.tsx` | Starts React |
| `app/` | The base of the app: the list of pages (router), the login session, the error page |
| `routes/` | One file for each page |
| `routes/admin/` | The admin pages |
| `features/` | Big parts of the pages, grouped by subject |
| `ui/` | Small parts used in many places: `Button`, `Card`, `Dialog`, `Drawer`, `Tabs`... |
| `layouts/` | The frame around the pages: the top bar and the menu |
| `api/` | The API setup, the error messages, the upload helper |
| `index.css` | The styles (Tailwind) and the colors |

### The pages (from `app/router.tsx`)

| Address | File | For |
|---|---|---|
| `/` | `routes/home.tsx` | Learner: my courses |
| `/catalogue` | `routes/catalogue.tsx` | Learner: all courses |
| `/courses/:id` | `routes/course.tsx` | Learner: one course |
| `/courses/:id/videos/:videoId` | `routes/lesson.tsx` | Learner: watch a video |
| `/courses/:id/quizzes/:quizId` | `routes/quiz.tsx` | Learner: quiz at the end of a chapter |
| `/admin` | `routes/admin/home.tsx` | Admin: list of courses |
| `/admin/courses/:id` | `routes/admin/builder.tsx` | Admin: build a course |
| `/admin/courses/:id/stats` | `routes/admin/stats.tsx` | Admin: statistics |
| `/admin/courses/:id/learners` | `routes/admin/learners.tsx` | Admin: learners of a course |
| `/admin/courses/:id/learners/:userId` | `routes/admin/learners-detail.tsx` | Admin: one learner |
| `/login` | `routes/login.tsx` | Everyone |
| `/certificates/:code` | `routes/certificate.tsx` | Everyone: check a certificate |

To add a page:
1. Create the file in `routes/`.
2. Add one line in `app/router.tsx`.

### The features (`features/`)

| Folder | For |
|---|---|
| `auth/` | The login form |
| `courses/` | Course cards, the list of chapters, the "next step" button |
| `player/` | The video player, the time bar, the speed menu, sending the progress |
| `quiz/` | The quiz inside a video and the quiz at the end of a chapter |
| `certificates/` | The format of the certificate code |
| `admin/` | The admin home page and the "new course" window |
| `builder/` | The course builder: the tree, drag and drop, the quiz editor, uploads |
| `stats/` | The statistics blocks |
| `learners/` | The learner list and learner details for the admin |

**How to read a file name:**
- `SomeName.tsx` (starts with a capital letter): a React component. It shows something on the screen.
- `some-logic.ts`, `*-rules.ts`, `*-state.ts`: only logic, nothing on the screen. Easy to test.
- `use-something.ts`: a React hook.

### How a page calls the API

Do not write `fetch` yourself. Use the hooks made by `pnpm gen`:

```ts
import { useMutation } from '@tanstack/react-query';
import { learnerEnrollMutation } from '@univerwin/contracts/query';

const enroll = useMutation({ ...learnerEnrollMutation() });
enroll.mutate({ path: { courseId: course.id } });
```

To read data: `useQuery(learnerGetCourseOptions({ path: { courseId } }))`.

How the hook names are made:
- They start with the contract area: `learner`, `admin`, `auth` or `public`.
- Then the `op` name from the `.tsp` file: `enroll` → `learnerEnroll`.
- Then the end: `Mutation` to change data, `Options` to read data.

Example: `op enroll` in `learner.tsp` → `learnerEnrollMutation`.

## 7. Add a new feature, step by step

Example: you add a new API address and a button on the website.

1. **Contract.** Add the address in the right `.tsp` file in `packages/contracts/src/`.
2. **Make the code.** Run `pnpm gen`. Docker must be on.
3. **Database (only if needed).** Add a new SQL file in `db/migrations/`. Run `pnpm gen` again.
4. **API.** In the right module:
   - Add a method in the `*.controller.ts`. Put `@Permission(...)` or `@Public()` on it, and check the data with `ZodPipe`.
   - Write the work in the `*.service.ts`.
   - Put small rules in `policies.ts`.
   - New controller or new service? Add it to the `*.module.ts`.
   - New module? Add it to `apps/api/src/app.module.ts`.
5. **Permission test.**
   - Add one row in `apps/api/test/matrix.ts`.
   - In `apps/api/test/matrix.int.spec.ts`, the test counts the API addresses: `expect(ops).toHaveLength(41)`. Add 1 to this number for each new address (41 → 42).
   - Every controller method must have `@Permission(...)` or `@Public()`. If it does not, a test fails.
6. **Tests.** Write a unit test for the rules (`*.spec.ts`) and an integration test for the address (`*.int.spec.ts`).
7. **Website.** Use the new hook in a page or a feature.
8. **Try it.** Rebuild the API and look at the website. See [the second guide, part 4](2-run-and-edit.md#4-api-see-your-changes).
9. **Check.** Run `pnpm verify`. All checks must pass.
10. **Commit.** Write one line, for example: `feat(learning): add course rating`.

## 8. Word list

| Word | Meaning |
|---|---|
| API | The server part that the website talks to |
| Controller | The door: it gets the HTTP request |
| Service | The room behind the door: it does the work |
| Module | A box with the controllers and services of one subject |
| Guard | It checks the login and the permission before the controller |
| Hook | A React function that starts with `use` |
| Kysely | A tool to write SQL in TypeScript |
| zod | A tool that checks the shape of data |
| TypeSpec | A language to describe API addresses |
| TanStack Query | A React tool. It loads data from the API and keeps it in memory |
| Migration | A SQL file that changes the tables |
| Seed | Demo data that is added when the project starts |
| Idempotent | You can do it two times. The result is the same as one time |
| Soft delete | "Delete" puts a mark on the row. The row stays in the table |
