# Run the project and see your changes

## 0. Before you start (only one time)

1. Install **Docker Desktop**. Open it.
2. Install **Node 24**. To check, run `node -v`.
3. Run `corepack enable`. This installs **pnpm** (a tool to install packages and run commands).
4. Go to the project folder and install the packages:
   ```bash
   pnpm install
   ```

## 1. Start the project

```bash
docker compose up --build
```

- The first time is slow (a few minutes).
- Wait. Then open **http://localhost:8080** in your browser.
- If the page does not open yet, wait one more minute.

Accounts to log in:

| Role | Email | Password |
|---|---|---|
| Admin | amel@univerwin.dz | amel-demo |
| Learner | sara@univerwin.dz | sara-demo |
| Learner (has not started "Sécurité des données"; good for tests) | lina@univerwin.dz | lina-demo |

Tip: add `-d` at the end to run it in the background:
```bash
docker compose up --build -d
```
Then you can see the messages of the API with:
```bash
docker compose logs -f api worker
```
Press `Ctrl + C` to stop reading the messages. (The project keeps running.)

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

**Terminal 1.** Start Docker:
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

**Why does this work?** The website on 5173 uses the files on your computer. When it needs data, it asks the API in Docker (on 8080). This is set in `apps/web/vite.config.ts`.

To stop: press `Ctrl + C` in terminal 2.

## 4. API: see your changes

The API cannot update by itself. After you change a file in `apps/api/src`, run:

```bash
docker compose up --build -d api worker
```

- Wait about 1 minute.
- Your data stays: users, courses and progress are not lost.
- To see errors: `docker compose logs -f api`.
- If you use the website on 5173, reload the page when the API is ready.

**A faster way to check API code: run the tests.** You do not need to rebuild for this.

Run one unit test file (very fast):
```bash
pnpm exec vitest run apps/api/src/modules/learning/policies.spec.ts
```

Run one integration test file (Docker must be on):
```bash
pnpm exec vitest run apps/api/src/modules/learning/enrollments.int.spec.ts
```

Find type errors in all the code:
```bash
pnpm typecheck
```

## 5. You changed the contract (a new or changed API address)

```bash
pnpm gen
docker compose up --build -d api worker
```

- `pnpm gen` makes the new types and hooks. Docker must be on.
- The second command rebuilds the API with the new contract.

The website on 5173 usually sees the new hooks by itself. If it does not, press `Ctrl + C` in terminal 2 and start it again.

## 6. You changed the database (a new migration file)

```bash
pnpm gen
docker compose up --build -d
```

- `pnpm gen` makes the new table types.
- The second command adds the new tables or columns and rebuilds everything.

## 7. Start again with clean data

Do this if the data looks wrong, or if you want the demo data back.

```bash
docker compose down -v
docker compose up --build
```

**Careful:** `down -v` **deletes all the data**. Then the project starts again with new demo data.

## 8. Before you commit

```bash
pnpm verify
```

This checks the code style, the types and the project rules. It also runs all the tests. All checks must pass.

The commit message is one line only. Example: `feat(learning): add course rating`.

## 9. Your work day, step by step

1. Open Docker Desktop.
2. Run `docker compose up -d`.
3. Run `pnpm --filter @univerwin/web dev`. Open http://localhost:5173.
4. Change the website. You see the change at once.
5. Change the API. Run `docker compose up --build -d api worker`. Then reload the page.
6. Before a commit, run `pnpm verify`.
7. At the end of the day, run `docker compose down`. (Your data is kept.)

## 10. Problems and solutions

| Problem | Solution |
|---|---|
| `port is already allocated` | Another program uses the same port. Close it, or change `WEB_PORT` in `.env` |
| On 5173, every API call fails | Docker is not running. Run `docker compose up -d`. Check that http://localhost:8080 opens |
| I do not see my API change | You did not rebuild. Run `docker compose up --build -d api worker` |
| Error: a type or a hook is missing | Run `pnpm gen` |
| The Docker build fails with "no space" | The disk is full. Run `docker builder prune` |
| Video uploads fail on 5173 | This is normal. The file storage (MinIO) only accepts uploads from http://localhost:8080. Test uploads on 8080 |
| The data looks old or wrong | Run `docker compose down -v`, then `docker compose up --build`. (This deletes all the data) |
