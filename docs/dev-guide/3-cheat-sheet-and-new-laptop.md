# Cheat sheet and new laptop checklist

Two things on one page:
- **Part A:** set up a new laptop (do it one time).
- **Part B:** the commands you use every day.

For the long explanations, see [run and edit](2-run-and-edit.md) and [code structure](1-code-structure.md).

## A. New laptop checklist

Tick each box. Do them in this order.

### A1. Install the tools

- [ ] **Git.** Check: `git --version`.
- [ ] **Docker Desktop.** Open it and wait until it says "running". Give it **8 GB of memory or more** (Settings → Resources).
- [ ] **Node 24.** Not an older one: the project refuses it. Check: `node -v` must start with `v24`.
- [ ] **pnpm.** Run `corepack enable`. Check: `pnpm -v` shows `10.34.9`.
- [ ] **A code editor** (for example VS Code) with these add-ons: ESLint, Prettier, and the TypeScript support. Turn on "format on save".
- [ ] **Windows only:** use **WSL** (a Linux inside Windows) and keep the project inside the WSL folders. The project uses `.sh` scripts, and Windows line endings (CRLF) can break them.

### A2. Tell git who you are

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

### A3. Log in to GitHub

Without this you cannot clone or push. Use one of these:
- **SSH key:** make a key with `ssh-keygen -t ed25519`. Add the public key in GitHub → Settings → SSH keys.
- **GitHub CLI:** run `gh auth login` and follow the questions.

Check: `gh auth status` (or `ssh -T git@github.com`).

### A4. Get the code

```bash
git clone https://github.com/Mehdi-Rh/Univerwin.git
cd Univerwin
pnpm install
```

- `pnpm install` also turns on the **commit message check**. If you skip it, bad commit messages are not stopped.
- Check: `git config core.hooksPath` must show `.githooks`.

### A5. Free the ports

These ports must be free: **8080** (website), **9000** and **9001** (MinIO), **5173** (website in dev mode).

Check on Mac or Linux: `lsof -i :8080`. If a program uses it, close it.

### A6. Start the project (needs internet the first time)

```bash
docker compose up --build -d
```

- The first time takes a few minutes. Docker downloads many images.
- Open **http://localhost:8080** and log in: `sara@univerwin.dz` / `sara-demo`.
- Admin: `amel@univerwin.dz` / `amel-demo`.

### A7. Prepare the browser tests (one time)

```bash
pnpm --filter @univerwin/web exec playwright install chrome
```

### A8. Prove that everything works

```bash
pnpm verify
```

It takes a few minutes. Docker must be on. If it passes, your laptop is ready.

### A9. What is NOT in git

These files stay on the old laptop. You do not need them.

| File | Why you do not need it |
|---|---|
| `CLAUDE.local.md` | Instructions for AI only |
| `docs/brainstorming/loop/logs/` | Raw AI logs. A summary is in `docs/for-ai/ai-log.md` |
| `.env` | Optional. The defaults in `compose.yaml` work. If you want one: `cp .env.example .env` |
| `node_modules/` | `pnpm install` makes it again |

Two old branches may only exist on the old laptop: `wip/task-14` and `failed/task-34`. On the new laptop run `git branch -r`. If you do not see them, they were never pushed.

## B. Daily cheat sheet

### B1. Start and stop

| I want to… | Command |
|---|---|
| Start everything | `docker compose up -d` |
| Start the website in dev mode | `pnpm --filter @univerwin/web dev` → open http://localhost:**5173** |
| See API errors | `docker compose logs -f api worker` (stop reading: `Ctrl + C`) |
| Stop everything (data is kept) | `docker compose down` |
| Delete all data and start fresh | `docker compose down -v` then `docker compose up --build -d` |

### B2. I changed a file. What do I run?

| I changed… | I run… |
|---|---|
| `apps/web/src` | Nothing. Look at **5173**. It updates by itself |
| `apps/web/src`, and I want 8080 to match | `docker compose up --build -d web` |
| `apps/api/src` | `docker compose up --build -d api worker` then `docker compose restart web` |
| `packages/contracts/src/*.tsp` | `pnpm gen` then the API command above |
| `db/migrations/*.sql` | `pnpm gen`, then `docker compose up --build -d`, then `docker compose restart web` |

- Why `restart web`? After a rebuild, the API gets a new address. The web server still uses the old one. You see error **502**. The restart fixes it.
- A new migration runs on the data you already have. Only the **new** files run. (The `migrate` service runs `dbmate up`.)
- Never edit files in `packages/contracts/generated/` or `apps/api/src/shared/db/types.ts`. Change the source, then run `pnpm gen`.

### B3. Tests

| I want to… | Command |
|---|---|
| Run one test file | `pnpm exec vitest run path/to/file.spec.ts` |
| Run one test file with a database | Same command. Use a file ending in `.int.spec.ts`. Docker must be on |
| Run only the tests for the files I changed | `pnpm test:related` |
| Find type errors fast | `pnpm typecheck` |
| Fix the code style | `pnpm format` |
| Run everything before a commit | `pnpm verify` |
| Run the browser journey | `pnpm test:e2e` |

### B4. Git

| I want to… | Command |
|---|---|
| See what I changed | `git status` and `git diff` |
| Make a branch for my work | `git switch -c feat/my-change` |
| Add my files | `git add path/to/file` (name the files; avoid `git add .`) |
| Commit | `git commit -m "feat(web): add a back button"` |
| Send my work to GitHub | `git push -u origin feat/my-change` |
| Get the latest work | `git pull` |

The commit message must be **one line**: `type(scope): summary`.
- Types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `chore`, `ci`, `build`.
- The scope uses small letters, numbers and `-`. Example: `fix(learning): stop a double enrol`.
- No second line. No `Co-Authored-By`.

Never commit `.env`, keys, `CLAUDE.local.md` or `docs/brainstorming/loop/logs/`.

### B5. My work day

1. Open Docker Desktop.
2. `docker compose up -d`
3. `pnpm --filter @univerwin/web dev`
4. Change the code. Look at 5173.
5. API change? Rebuild (see B2).
6. Run the one test file for what you changed.
7. `pnpm verify`, then commit.
8. `docker compose down`

## C. When something breaks

| Problem | What to do |
|---|---|
| Error **502** on every API call | `docker compose restart web` |
| On 5173 every API call fails | Docker is off. Run `docker compose up -d` and check that 8080 opens |
| I changed the API but nothing changes | You did not rebuild. See B2 |
| I changed the website but 8080 is the same | 8080 is a copy. Use 5173, or run `docker compose up --build -d web` |
| A type or a hook is missing | `pnpm gen` |
| `pnpm install` says the Node version is wrong | You are not on Node 24. Run `node -v` |
| `port is already allocated` | Close the other program, or change `WEB_PORT` in `.env` |
| Build fails with "no space" | `docker builder prune` |
| A shell script fails with `^M` or "bad interpreter" (Windows) | Line endings problem. Work inside WSL and clone again there |
| Video upload fails on 5173 | Normal. Upload on 8080 |
| Git refuses my commit | The message is not one line in the form `type(scope): summary` |
| `pnpm verify` fails on "generated files" | Someone edited a generated file, or you forgot `pnpm gen`. Run `pnpm gen` and commit the result |
| A test fails and I do not know why | Run only that file, and read the first error. Do not delete or weaken the test |

## D. Where to read next

1. [Code structure](1-code-structure.md): parts 1, 2 and 7 (about 10 minutes).
2. [Run and edit](2-run-and-edit.md): the long version of part B.
3. [Design](../../DESIGN.md): the anti-skip rules and the statistics.
4. A rule you do not know (for example `R-FE-01`)? Look it up: `grep -n -A8 'R-FE-01' docs/brainstorming/CONVENTIONS.md`.
