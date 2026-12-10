# Commands for this project

**How to use this page:**
- **Part 1** has the 16 commands you use almost every day. Learn only these first.
- The other parts are a list to search with `Ctrl + F`. Do not read them from top to bottom.

| Part | Subject |
|---|---|
| 1 | **The commands you use every day** |
| 2 | More project commands (pnpm) |
| 3 | More Docker commands |
| 4 | The Docker services |
| 5 | Look inside the database and the queue |
| 6 | More git commands |
| 7 | Helper commands for Windows, Mac and Linux |

Run every command in the **root folder** of the project (the `Univerwin` folder).

## 1. The commands you use every day

**Start and stop**

| Command | What it does |
|---|---|
| `docker compose up -d` | Starts the app in Docker |
| `pnpm --filter @univerwin/web dev` | Starts the website on http://localhost:5173. It updates when you save |
| `docker compose ps` | Shows what is running. **Run it first when nothing works** |
| `docker compose down` | Stops the app. Your data is kept |

**After you change the API**

| Command | What it does |
|---|---|
| `docker compose up --build -d api worker` | Rebuilds the API and the worker (about 1 minute) |
| `docker compose restart web` | Run it right after the rebuild. It avoids error 502 |
| `docker compose logs -f api` | Shows the API messages (your `console.log`). `Ctrl + C` to stop |

**Check your work**

| Command | What it does |
|---|---|
| `pnpm exec vitest run path/to/file.spec.ts` | Runs one test file |
| `pnpm exec vitest path/to/file.spec.ts` | Same, and it runs again each time you save. `q` to quit |
| `pnpm typecheck` | Finds type errors. Fast |
| `pnpm verify` | Runs every check. Do it before each commit |

**Git**

| Command | What it does |
|---|---|
| `git status` | Shows what you changed |
| `git switch -c fix/my-change` | Makes a new branch. Work on a branch, not on `main` |
| `git add path/to/file` | Adds one file to the next commit |
| `git commit -m "fix(web): short summary"` | Commits. **One line only**: `type(scope): summary` |
| `git push -u origin fix/my-change` | Sends your branch to GitHub |

**Only when needed:** `pnpm gen` (after you change a `.tsp` or a migration file, Docker must be on) and `docker compose down -v` (deletes all data and starts fresh).

## 2. More project commands (pnpm)

**Check the code**

| Command | What it does |
|---|---|
| `pnpm verify` | Runs everything before a commit: style, types, project rules, generated files, all tests. A few minutes |
| `pnpm verify:ci` | What the GitHub CI runs: static checks, `@critical` tests and the browser test |
| `pnpm lint` | Checks the style (ESLint and Prettier). Does not change files |
| `pnpm typecheck` | Finds type errors in all the code. Fast |
| `pnpm check` | Checks the migration files and the CSS rules |
| `pnpm check:gen` | Checks that generated files are up to date |
| `pnpm format` | Fixes the style of **all** files. Use it only when `git status` is clean |

**Tests**

| Command | What it does |
|---|---|
| `pnpm test` | All unit and integration tests. Docker must be on |
| `pnpm test:unit` | Only unit tests. Fast. No Docker needed |
| `pnpm test:int` | Only integration tests (a real database). Docker must be on |
| `pnpm test:critical` | Only the high-risk tests (tagged `@critical`) |
| `pnpm test:related` | Only the tests of the files you changed |
| `pnpm test:e2e` | The browser journey (Playwright). Slow |
| `pnpm test:screens` | The screenshot tests (Playwright) |
| `pnpm exec vitest run path/to/file.spec.ts` | One test file |
| `pnpm exec vitest path/to/file.spec.ts` | One test file in **watch mode**: it runs again each time you save. Press `q` to quit |
| `pnpm exec vitest run path/to/file.spec.ts -t "part of the test name"` | Only the tests whose name contains this text |
| `pnpm exec vitest run scripts/docs-links.spec.ts` | Checks the links and headings in the docs |
| `pnpm --filter @univerwin/web exec playwright install chrome` | Installs the browser for `test:e2e`. One time |

**Generate code**

| Command | What it does |
|---|---|
| `pnpm gen` | Makes the API client from the contract (`.tsp`) and the database types from the migrations. Docker must be on |
| `pnpm --filter @univerwin/contracts gen` | Only the contract part |
| `pnpm --filter @univerwin/api gen` | Only the database types |

Never edit the generated files by hand.

**Run the website in development mode**

| Command | What it does |
|---|---|
| `pnpm install` | Installs the packages. Run it after you pull new code |
| `pnpm --filter @univerwin/web dev` | Starts the website on http://localhost:5173. You see edits at once |
| `pnpm --filter @univerwin/web build` | Builds the website like for production. Rarely needed |
| `pnpm --filter @univerwin/web typecheck` | Type check, website only |
| `pnpm --filter @univerwin/api typecheck` | Type check, API only |

**Format only the files you changed**

Git Bash, Mac or Linux:
```bash
pnpm exec prettier --write --ignore-unknown $(git diff --name-only --diff-filter=d HEAD) $(git ls-files --others --exclude-standard)
```

PowerShell:
```powershell
pnpm exec prettier --write --ignore-unknown (git diff --name-only --diff-filter=d HEAD) (git ls-files --others --exclude-standard)
```

## 3. More Docker commands

`-d` means "in the background": the terminal stays free.
`--build` means "make the copy of the code again". Without it, Docker uses the old copy.

**Start and stop**

| Command | What it does |
|---|---|
| `docker compose up -d` | Starts everything (uses the last copy of the code) |
| `docker compose up --build -d` | Rebuilds everything, then starts it |
| `docker compose up --build -d api worker` | Rebuilds only the API and the worker |
| `docker compose up --build -d web` | Rebuilds only the website that is served on 8080 |
| `docker compose restart web` | Restarts the web part. **Run it after you rebuild the API**, to avoid error 502 |
| `docker compose restart api` | Restarts the API without a rebuild |
| `docker compose stop` | Stops everything. Containers are kept |
| `docker compose down` | Stops and removes the containers. **Data is kept** |
| `docker compose down -v` | Same, and **deletes all the data**. Use it to start fresh |

**Look at what is running**

| Command | What it does |
|---|---|
| `docker compose ps` | Shows each service and if it is up. **Run this first when nothing works** |
| `docker compose ps -a` | Also shows the services that already stopped (`migrate`, `seed`) |
| `docker compose logs -f api worker` | Shows the messages of the API and the worker as they come. `Ctrl + C` to stop reading |
| `docker compose logs api --tail 50` | The last 50 lines of the API |
| `docker compose logs api --since 5m` | The API messages of the last 5 minutes |
| `docker compose logs migrate seed` | What the migration and the seed did |
| `docker compose logs postgres` | The database messages |
| `docker compose config --services` | Lists the service names |

**Clean the disk**

| Command | What it does |
|---|---|
| `docker system df` | Shows how much disk Docker uses |
| `docker builder prune` | Deletes the build cache. Fixes "no space" errors |
| `docker image prune` | Deletes old images that nothing uses |

If you see "cannot connect to the Docker daemon", Docker Desktop is not running. Open it and wait until it says "running".

## 4. The Docker services

| Service | What it is | Port on your laptop |
|---|---|---|
| `postgres` | The database (Postgres 17) | none |
| `valkey` | The queue and session store | none |
| `minio` | The file storage (videos, images) | 9000, console 9001 |
| `minio-init` | Makes the storage bucket, then stops | none |
| `migrate` | Runs the new migrations, then stops | none |
| `seed` | Adds the demo data, then stops | none |
| `api` | The API (NestJS) | none (reached through `web`) |
| `worker` | The background jobs | none |
| `web` | nginx: the website on 8080, and it passes the API calls to `api` | 8080 |

`migrate`, `minio-init` and `seed` stop by themselves. It is normal that `docker compose ps` does not show them as running.

## 5. Look inside the database and the queue

| Command | What it does |
|---|---|
| `docker compose exec postgres psql -U univerwin -d univerwin` | Opens the database in the terminal |
| `\dt` (inside psql) | Lists the tables |
| `\d users` (inside psql) | Shows the columns of the table `users` |
| `SELECT id, email, role FROM users;` (inside psql) | Reads some data. Do not forget the `;` |
| `\q` (inside psql) | Leaves psql |
| `docker compose exec valkey valkey-cli` | Opens the queue and session store |
| `KEYS *` (inside valkey-cli) | Lists the keys. `exit` to leave |

Prefer to only **read**. Do not change data by hand. If it breaks, use `docker compose down -v`.

MinIO has a web page: http://localhost:9001 (user `univerwin`, password `univerwin-dev-secret`).

## 6. More git commands

| Command | What it does |
|---|---|
| `git status` | Shows what changed |
| `git diff` | Shows the changes line by line |
| `git diff --stat` | Shows only how many lines changed per file |
| `git switch -c feat/my-change` | Makes a new branch and goes to it |
| `git switch main` | Goes back to `main` |
| `git add path/to/file` | Adds one file to the next commit |
| `git commit -m "type(scope): summary"` | Makes a commit. **One line only** |
| `git push -u origin feat/my-change` | Sends the branch to GitHub (first time) |
| `git push` | Sends new commits |
| `git pull` | Gets the latest work |
| `git log --oneline -10` | The last 10 commits, one line each |
| `git restore path/to/file` | Throws away your changes in one file |
| `git restore .` | Throws away **all** your changes. Be careful |
| `git reset --soft HEAD~1` | Undoes the last commit and keeps your changes |
| `git stash` / `git stash pop` | Puts your changes aside, then brings them back |
| `git config core.hooksPath` | Must show `.githooks` |

Commit types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `chore`, `ci`, `build`.

## 7. Helper commands for Windows, Mac and Linux

| I want to… | PowerShell (Windows) | Git Bash, Mac, Linux |
|---|---|---|
| See what uses port 8080 | `netstat -ano \| findstr :8080` | `lsof -i :8080` |
| Search a word in the code | `Select-String -Path apps\*\src\* -Pattern "word" -Recurse` | `grep -rn "word" apps/*/src` |
| Search in the docs | `Select-String -Path docs\* -Pattern "word" -Recurse` | `grep -rn "word" docs/` |
| Find a rule by its ID | `Select-String -Path docs\brainstorming\CONVENTIONS.md -Pattern "R-FE-01" -Context 0,8` | `grep -n -A8 'R-FE-01' docs/brainstorming/CONVENTIONS.md` |
| Find `console.log` in my changes | `git diff \| Select-String console.log` | `git diff \| grep console.log` |
| Show a file | `Get-Content path\to\file` | `cat path/to/file` |
| Check the Node version | `node -v` | `node -v` |
| Check the tool versions | `node -v; pnpm -v; docker --version; git --version` | `node -v && pnpm -v && docker --version && git --version` |
