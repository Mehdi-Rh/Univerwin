# Run the project and see your changes

**How to use this page:**
- The first time, do **parts 0 and 1**.
- Every day, follow **part 9** (your work day).
- Something does not work? Go to **part 11**.

| Part | Subject |
|---|---|
| 0 | Before you start (only one time) |
| 1 | Start the project |
| 2 | Important: Docker does not see your changes |
| 3 | Website: see your changes at once |
| 4 | API: see your changes |
| 5 | You changed the contract |
| 6 | You changed the database |
| 7 | Start again with clean data |
| 8 | Run the tests |
| 9 | Your work day, step by step |
| 10 | Before you commit |
| 11 | Problems and solutions |

To understand the code, read [the first guide](1-code-structure.md).

## 0. Before you start (only one time)

1. Install **Docker Desktop**. Open it.
2. Install **Node 24**. To check, run `node -v`.
3. Run `corepack enable`. This installs **pnpm** (a tool to install packages and run commands).
4. Go to the project folder and install the packages:
   ```bash
   pnpm install
   ```
   This also turns on a check for commit messages (see part 10).

## 1. Start the project

```bash
docker compose up --build -d
```

- The first time is slow (a few minutes).
- `-d` means "in the background": the terminal is free when the command ends.
- Then open **http://localhost:8080**. If the page does not open yet, wait one more minute.

Accounts to log in:

| Role | Email | Password |
|---|---|---|
| Admin | amel@univerwin.dz | amel-demo |
| Learner | sara@univerwin.dz | sara-demo |
| Learner (has not started "Sécurité des données"; good for tests) | lina@univerwin.dz | lina-demo |

Useful addresses:

| Address | What |
|---|---|
| http://localhost:8080 | The website (learner and admin) |
| http://localhost:5173 | The website in development mode (part 3) |
| http://localhost:9001 | MinIO: see the uploaded files. User `univerwin`, password `univerwin-dev-secret` |

To see the messages of the API and the worker (for example, errors):
```bash
docker compose logs -f api worker
```
Press `Ctrl + C` to stop reading the messages. (The project keeps running.)

To stop the project:
```bash
docker compose down
```
Your data is kept.

## 2. Important: Docker does not see your changes

When Docker starts, it makes a **copy** of the code.
If you change a file after that, the copy does not change.
So the app in Docker does not show your change.

This is what to do:

| You change files in… | How to see the change |
|---|---|
| The website (`apps/web/src`) | You see it **at once** (part 3) |
| The API (`apps/api/src`) | Rebuild the API. It takes about 1 minute (part 4) |
| The contract (`packages/contracts/src/*.tsp`) | Run `pnpm gen`, then rebuild the API (part 5) |
| The database (`db/migrations`) | Run `pnpm gen`, then rebuild everything (part 6) |

## 3. Website: see your changes at once

Open **2 terminals**.

**Terminal 1.** Start Docker (if it is not started yet):
```bash
docker compose up -d
```

**Terminal 2.** Start the website in development mode. Keep this terminal open:
```bash
pnpm --filter @univerwin/web dev
```

Now open **http://localhost:5173**. (Not 8080!)

- Change a file in `apps/web/src`. Save it.
- The page changes by itself in about 1 second. You do not need to reload the page.
- You log in the same way as on 8080.
- **One limit: on 5173, video uploads (admin) do not work.** Test uploads on 8080.

**Why does this work?** The website on 5173 uses the files on your computer. When it needs data, it asks the API in Docker (through 8080). This is set in `apps/web/vite.config.ts`.

To stop: press `Ctrl + C` in terminal 2.

**Note:** your changes are not on 8080 yet. 8080 shows the copy in Docker. To update 8080 too, run `docker compose up --build -d web`.

## 4. API: see your changes

The API cannot update by itself. After you change a file in `apps/api/src`, run these 2 commands:

```bash
docker compose up --build -d api worker
docker compose restart web
```

- The first command rebuilds the API and the worker. It takes about 1 minute.
- The second command is **needed**. When the API restarts, it gets a new network address. The `web` part (nginx) still uses the old address, so every API call fails with error **502**. A restart of `web` fixes this.
- Your data stays: users, courses and progress are not lost.
- To see errors: `docker compose logs -f api`.
- Then reload the page in the browser (8080 or 5173).

**A faster way to check API code: run the tests.** You do not need to rebuild for this. See part 8.

## 5. You changed the contract (a new or changed API address)

```bash
pnpm gen
docker compose up --build -d api worker
docker compose restart web
```

- `pnpm gen` makes the new types and hooks. Docker must be on.
- The next 2 commands rebuild the API with the new contract (like part 4).

The website on 5173 sees the new hooks by itself.

## 6. You changed the database (a new migration file)

```bash
pnpm gen
docker compose up --build -d
docker compose restart web
```

- `pnpm gen` makes the new table types.
- The second command adds the new tables or columns and rebuilds everything.
- The third command avoids the error 502 (see part 4).

## 7. Start again with clean data

Do this if the data looks wrong, or if you want the demo data back.

```bash
docker compose down -v
docker compose up --build -d
```

**Careful:** `down -v` **deletes all the data**. Then the project starts again with new demo data.

## 8. Run the tests

Tests are files that end with `.spec.ts`. They are next to the code they test.

Run one test file. This is the fastest way to check your code:
```bash
pnpm exec vitest run apps/api/src/modules/learning/policies.spec.ts
```

Run one integration test file (a test with a real database). Docker must be on. It starts its own database, so your data is not touched:
```bash
pnpm exec vitest run apps/api/src/modules/learning/enrollments.int.spec.ts
```

Other test commands:

| Command | What it does |
|---|---|
| `pnpm typecheck` | Finds type errors in all the code. Fast |
| `pnpm test:unit` | All unit tests. Fast |
| `pnpm test` | All unit and integration tests. Slower. Docker must be on |
| `pnpm test:e2e` | Opens a real browser and does a full learner visit. Slow. The first time, run `pnpm --filter @univerwin/web exec playwright install chrome` |

## 9. Your work day, step by step

1. Open Docker Desktop.
2. Run `docker compose up -d`.
3. Run `pnpm --filter @univerwin/web dev`. Open http://localhost:5173.
4. Change the website. You see the change at once.
5. Change the API. Run `docker compose up --build -d api worker`, then `docker compose restart web`. Then reload the page.
6. Before a commit, run `pnpm verify`.
7. At the end of the day, run `docker compose down`. (Your data is kept.)

## 10. Before you commit

```bash
pnpm verify
```

This checks the code style, the types and the project rules. It also runs all the tests. It takes a few minutes. All checks must pass.

The commit message must be **one line**, in this form: `type(scope): summary`.

- `type` is one of: `feat` (new feature), `fix` (bug fix), `docs`, `test`, `refactor`, `perf`, `chore`, `ci`, `build`.
- `scope` is the part you changed, for example `learning` or `web`.
- Example: `feat(learning): add course rating`.

If the message is not in this form, git refuses the commit and shows an error.

## 11. Problems and solutions

| Problem | Solution |
|---|---|
| Error **502** on all API calls | Run `docker compose restart web` (see part 4) |
| On 5173, every API call fails | Docker is not running. Run `docker compose up -d`. Check that http://localhost:8080 opens |
| I do not see my API change | You did not rebuild. Run `docker compose up --build -d api worker`, then `docker compose restart web` |
| I do not see my website change on 8080 | 8080 shows the copy in Docker. Use 5173, or run `docker compose up --build -d web` |
| Error: a type or a hook is missing | Run `pnpm gen` |
| `port is already allocated` | Another program uses the same port. Close it, or change `WEB_PORT` in `.env` (copy `.env.example` to `.env` first) |
| The Docker build fails with "no space" | The disk is full. Run `docker builder prune` |
| Video uploads fail on 5173 | This is normal. The file storage (MinIO) only accepts uploads from http://localhost:8080. Test uploads on 8080 |
| Git refuses my commit | The message is not in the right form. See part 10 |
| The data looks old or wrong | Run `docker compose down -v`, then `docker compose up --build -d`. (This deletes all the data) |
