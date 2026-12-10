# Start here

Read **only this page** on your first day. It is enough for your first week.

Other pages are for later. Do not read them now (see the end of this page).

## 1. Set up your laptop (one time, about 1 hour)

Tick each box. Do them in order.

- [ ] **Install** Git, Docker Desktop (open it), and Node **24**. Then run `corepack enable`.
  - Windows: use **WSL** (a Linux inside Windows). Do all the steps in the Ubuntu app.
  - Windows without WSL: use **Git Bash** for all commands, and run `git config --global core.autocrlf input` **before** you clone.
- [ ] **Check the tools.** `node -v` shows `v24...` and `pnpm -v` shows `10.34.9`.
- [ ] **Tell git who you are.**
  ```bash
  git config --global user.name "Your Name"
  git config --global user.email "you@example.com"
  ```
- [ ] **Log in to GitHub** (`gh auth login`, or an SSH key).
- [ ] **Get the code.**
  ```bash
  git clone https://github.com/Mehdi-Rh/Univerwin.git
  cd Univerwin
  pnpm install
  git config core.hooksPath .githooks
  ```
- [ ] **Start the app.** `docker compose up --build -d` (the first time takes a few minutes). Open http://localhost:8080 and log in with `sara@univerwin.dz` / `sara-demo`.
- [ ] **Check everything.** `pnpm verify` must pass (a few minutes, Docker must be on).

The editor: install **Prettier** and **ESLint**, and turn on "format on save".

## 2. Your daily work

Two places show the app:
- **http://localhost:5173** is the website on your laptop. It updates **at once** when you save. Use it for website work.
- **http://localhost:8080** is the copy inside Docker. It does **not** update when you save.

| I want to… | Command |
|---|---|
| Start my day | `docker compose up -d` then `pnpm --filter @univerwin/web dev` |
| See my website change | Save the file. Look at **5173** |
| See my API change | `docker compose up --build -d api worker` then `docker compose restart web`. Reload the page |
| Check my code with a test | `pnpm exec vitest run path/to/file.spec.ts` |
| Check before a commit | `pnpm verify` |
| End my day | `docker compose down` (your data is kept) |

The API cannot update at once. It takes about 1 minute to rebuild. A test is faster than a rebuild.

**Fix the style of only the files I changed:**
- Git Bash, Mac, Linux:
  ```bash
  pnpm exec prettier --write --ignore-unknown $(git diff --name-only --diff-filter=d HEAD) $(git ls-files --others --exclude-standard)
  ```
- PowerShell:
  ```powershell
  pnpm exec prettier --write --ignore-unknown (git diff --name-only --diff-filter=d HEAD) (git ls-files --others --exclude-standard)
  ```

Do not run `pnpm format` unless `git status` is clean. If one command changes many files you did not touch, it is the Windows line-ending problem (see part 4).

## 3. The 6 rules

1. **One-line commits:** `type(scope): summary`. Example: `fix(web): show the back button`. Types: `feat fix perf refactor test docs chore ci build`.
2. **Never edit generated files** (`packages/contracts/generated/`, `apps/api/src/shared/db/types.ts`). Change the source and run `pnpm gen`.
3. **Contract first** for a new API address: edit the `.tsp` file, run `pnpm gen`, then write the code.
4. **Never delete or weaken a test** to make it pass.
5. **Do not add features** that are not in the scope: `docs/for-ai/strategy/requirements.md`.
6. **Work on a branch**, not on `main`: `git switch -c fix/my-change`.

Write a comment on each new function that says what it does and what it does not do. The project does this on purpose.

## 4. When something breaks

First run `docker compose ps`. It shows what is running.

| Problem | Fix |
|---|---|
| Error **502** on API calls | `docker compose restart web` |
| 5173 shows errors on every API call | Docker is off. Run `docker compose up -d` |
| I changed the API and nothing changed | Rebuild it (see part 2) |
| `pnpm` or `node` not found | Close VS Code and open it again. Check `node -v` |
| Red errors in the editor (`react/jsx-runtime`) | Run `pnpm install`, then in VS Code run "TypeScript: Restart TS Server" |
| A type or a hook is missing | `pnpm gen` |
| Git refuses my commit | The message must be one line in the form `type(scope): summary` |
| Many files changed after formatting (Windows) | Line endings. `git restore .`, then `git config --global core.autocrlf input`, then clone again |
| The data looks wrong | `docker compose down -v`, then `docker compose up --build -d`. This **deletes all data** |

More problems: [run and edit, part 11](2-run-and-edit.md#11-problems-and-solutions).

## 5. Your first task

Choose a **small website change** (a word or a colour). It needs no `pnpm gen`.

1. `git switch -c fix/my-first-change`
2. Change the code. Look at 5173.
3. Run the test file next to it, then `pnpm verify`.
4. `git add path/to/file`, then `git commit -m "fix(web): ..."`.
5. `git push -u origin fix/my-first-change`.

## 6. Other pages (only when you need them)

| Page | Open it when… |
|---|---|
| [Code structure](1-code-structure.md) | you want to know where the code is. Read parts 1, 2 and 7 first |
| [Run and edit](2-run-and-edit.md) | you want the long explanation of Docker and your work day |
| [Commands](5-commands.md) | you need a command (Docker, tests, git, database). It is a list to search with `Ctrl + F` |
