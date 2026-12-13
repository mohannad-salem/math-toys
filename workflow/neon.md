# Builders: Neon or a Claude thread (hybrid)

In this repo each ticket is built by one of two builders, and Mohannad can switch any ticket between them:

- **Neon:** Gemini 4 Neon (Google Antigravity's `agy` command line, on Mohannad's Google AI Pro plan), run locally by Claude with `/dispatch-neon`. Saves Claude usage. This is the **default builder**.
- **Claude thread:** a Sonnet thread in the Claude Code Project "Math Toys", as the kit was built for.

Mohannad chose this hybrid setup for this repo (2026-12-12, "Yes, same as agent-village"). His global rule bans outside builders; Neon is the exception he granted for this repo, on these terms: Neon never gets GitHub access, a GitHub token or write access to any repo, and Claude checks and pushes everything Neon makes. The reviewer routines, CI, the merge workflow, the Codex review at gate 2 and Mohannad's merge into main are the same for both builders.

## Choosing the builder

Each ticket carries one label: `builder-neon` or `builder-claude`.

- Neon by default. Pick a Claude thread when Neon has failed the same ticket twice, when Neon's weekly quota (`agy usage`) is under 20%, or when Mohannad asks for it.
- Planning: `/plan-feature` makes the issues (labels `ticket`, `ready`). In the plan Claude shows a builder next to each issue (Neon unless one of the reasons above applies); Mohannad approves the plan with the builders (gate 1). Claude then adds `builder-neon` or `builder-claude` to each issue. Skip the Project's own plan step: the issues are the plan.
- Never run both builders on one ticket at once. The `in-progress` label marks a ticket that a builder has started.

## Starting a ticket

- **Neon:** `/dispatch-neon <issue>` in an ordinary `claude` session (see below).
- **Claude thread:** Claude moves the issue from `ready` to `in-progress` and gives Mohannad this line to paste into the Project's main conversation:
  `Build issue #<N> on milestone/<slug> in one thread now, with no plan step: exactly that issue and its acceptance criteria. The pull request goes into milestone/<slug> and says Closes #<N>.`

## Switching a ticket

- **Before it starts:** swap the label (`gh issue edit <N> --remove-label builder-neon --add-label builder-claude`, or the other way), then start it the new way.
- **Neon to Claude, mid-ticket:** `/dispatch-neon to-claude <issue>`. If Neon's commits are worth keeping and pass the checks below, Claude pushes its branch (no pull request) and the paste line becomes "...continue on branch feat/<N>-<name>, which has Neon's start, then open the pull request..."; otherwise Claude removes the worktree. Then it swaps the label and gives the paste line.
- **Claude to Neon, mid-ticket:** Mohannad stops the thread in the Project. If the thread pushed a branch without opening a pull request, `/dispatch-neon <issue>` starts Neon from that branch instead of the milestone branch, and checks only the commits Neon adds. If the thread already opened a pull request, leave it to the reviewer, or close it first. Claude swaps the label.
- A reviewer `changes-requested` goes back to whichever builder built the pull request: `/dispatch-neon fix <PR>` for Neon's (its body says "Built by Gemini 4 Neon"), the thread itself for a Claude thread's.

## How a Neon ticket flows

1. `/dispatch-neon <issue>` (Claude, in an ordinary `claude` session) makes a separate worktree on `feat/<issue>-<short-name>` from `milestone/<slug>` and runs Neon there headless with the prompt below. One Neon ticket at a time until its limits here are known.
2. Neon builds, runs the test and lint commands from CLAUDE.md, and commits. It cannot push: its worktree has no push address, `gh` gets a dead token, and Antigravity's permission rules deny `git push`, `git config` and `gh`.
3. Claude checks every new commit (author is Mohannad, no `Co-authored-by`, "Generated with", Antigravity or Gemini lines), checks no protected path changed, and runs every CLAUDE.md command itself, plus `npm run check:budget` (the 150 KB first-download limit, D-005). If the ticket changes anything on screen, Claude also runs `npm run dev` and looks at it in the built-in browser against docs/design.md and docs/mockups/direction-3-museum-exhibit.html (light and dark, desktop and phone width, the toy animating) before the pull request opens, because the merge workflow merges as soon as the reviewer approves and CI passes. Then Claude pushes and opens a normal (not draft) pull request into `milestone/<slug>` with `Closes #<issue>`.
4. The reviewer routines review. On `changes-requested`, `/dispatch-neon fix <PR>` runs Neon again in the same worktree with the newest "Reviewer:" comment's numbered fixes; Claude checks and pushes once.
5. After the merge, `/dispatch-neon clean <issue>` removes the worktree and the local branch and closes the issue ("Closes #N" only closes issues on merges into main).

## Protected paths

Neon never changes these: `docs/`, `.github/`, `.claude/`, `workflow/`, `CLAUDE.md`, `AGENTS.md`, `design.ps1`, `design.sh`, and the tools and checks that grade its work: `eslint.config.*`, `.prettierrc*`, `prettier.config.*`, `tsconfig*.json`, `vite.config.*`, `vitest.config.*`, `vitest.workspace.*`, `playwright.config.*`, `wrangler.*`, `.npmrc`, `.nvmrc`, the budget check script that `npm run check:budget` runs, and the `scripts` and `engines` blocks of `package.json`.

The scaffold ticket is the one exception: it creates those tool files and scripts (what the top of `.github/workflows/ci.yml` lists). Claude reads each of them line by line before pushing. After the scaffold has merged they are protected.

Libraries: the stack table in docs/architecture.md is the list (React, KaTeX, Vite, TypeScript, Vitest, Playwright with axe, ESLint with typescript-eslint), plus their usual companion packages for development only (type packages, the Vite React plugin, ESLint plugins and configs, a test DOM such as jsdom). The Fontsource font packages in D-021 are allowed as development dependencies. Runtime dependencies are only `react`, `react-dom` and `katex`, because every one counts against the 150 KB budget. Drawing and plot libraries are never allowed (CLAUDE.md). If Neon's `package.json` diff adds anything else, Claude pushes nothing and tells Mohannad: a new library needs a decision first.

## The prompt Neon gets (Claude fills in the brackets)

```
You are the builder for one GitHub issue in this repository. Your working folder is a git worktree on branch feat/<issue>-<name>, based on milestone/<slug>.

Read first: CLAUDE.md, docs/architecture.md, docs/data-model.md, docs/decisions.md, docs/design.md, the feature doc docs/features/<file>.md, and this issue:
<issue title, body and acceptance criteria, pasted>

Rules:
- Build only what the issue asks. Write a test for every acceptance criterion. Run CLAUDE.md's test and lint commands until they pass.
- In this shell, type npm.cmd instead of npm (for example npm.cmd ci, npm.cmd run lint, npm.cmd test). Plain npm is blocked by this computer's script policy.
- Commit with git add and git commit, in a few clear commits. The commit message is a short summary line, plus a body if needed. Write commit messages in plain words with no brackets, $, backticks, semicolons or ampersands: those are refused and end your run. Never add Co-authored-by, "Generated with", or any line naming Antigravity, Gemini or an AI.
- Run one command at a time. Never chain commands with ;, &&, | or $( ): a chained command is refused and ends your run.
- Read files with your read_file tool. To list, search or check files, use only Get-ChildItem, Get-Content, Select-String or Test-Path, with relative paths inside your folder (no .., no drive letters, no quotes or brackets). Any other command not in CLAUDE.md is refused and ends your run.
- Never push, never run gh, never change git config, never switch or reset branches, never touch other folders.
- Never run npx or npm exec. If the browser tests fail only because the Playwright browser is missing, say so in your final message and carry on: Claude installs it and runs those tests.
- Never change docs/, .github/, .claude/, workflow/, CLAUDE.md, AGENTS.md, design.ps1, design.sh, eslint.config.*, .prettierrc*, prettier.config.*, tsconfig*.json, vite.config.*, vitest.config.*, vitest.workspace.*, playwright.config.*, wrangler.*, .npmrc, .nvmrc, the budget check script, or the scripts and engines blocks of package.json. The tools, their settings and the checks that grade your work are the consultant's.<scaffold only: This issue is the scaffold, so you create those tool files and scripts once, exactly as the top of .github/workflows/ci.yml lists.>
- Never add a library that docs/architecture.md does not list. Runtime dependencies are only react, react-dom and katex. Never add a drawing or plot library. Never call any outside service, never deploy and never run wrangler.
- Folders whose names contain @ (inside node_modules) can't be used in commands: read those files with read_file.
- If the docs and decisions don't answer a design choice, stop building that part and describe the question with 2 or 3 options.
- If something you need is missing (a tool, a file, a command), say exactly what and stop. Do not mock or guess.

Finish with: what you built, the test and lint summary lines, anything the reviewer should look at closely, and any open question.
```

## Limits and settings

- Model: `gemini-4-neon-medium` (raise to `-high` for one hard ticket). `--print-timeout 45m`.
- Neon's permission rules are `workflow/neon-agy-settings.json`, passed with `agy --settings` on every run, so they apply to this project's runs only and agy's global settings stay untouched. Claude passes the main clone's copy, outside Neon's worktree, so Neon can't loosen them. Its tool rule allows `npm`, `npm.cmd` and `node` (the commands in CLAUDE.md); `npx`, `npm exec`, global installs, publishing, `docker` and anything touching `.env` are denied.
- PowerShell's execution policy on this PC is Restricted (Mohannad keeps it), so `npm.ps1` fails in Neon's shell: Neon types `npm.cmd`.
- Playwright's browser: Neon can't run `npx playwright install`. Claude installs Chromium in the worktree (`npx playwright install chromium`) before starting Neon on any ticket after the scaffold, and after the scaffold's run before its own checks.
- agy trusts only the folder `My Projects/math-toys-worktrees`, where Neon's worktrees live. The trust comes from `trustedWorkspaces` in workflow/neon-agy-settings.json (per run, never saved). If agy still asks to trust a folder, accept that folder only, never the whole user folder.
- Telemetry stays off in Antigravity (Settings, Enable Telemetry), so the code is not used for training.
- No Antigravity Remote Agents and no GitHub MCP server or token for Neon: it never gets GitHub access.
- Check quota before each dispatch: `agy usage`. AI credit overages stay on Never.
- First run of a new test command: run it under `timeout` first. A test runner that starts copies of itself needs a guard (an environment flag), or it can freeze the PC (it happened in another project).

## Lessons from roblox-meme-tycoon and agent-village (built in above)

- Any refused command ends the whole headless run with an empty answer. Read `denied_actions` in the JSON output, and the refused command in `~/.gemini/antigravity-cli/conversations/<conversation_id>.db` (sqlite: search the `steps` table for "permission check failed"). Add an allow rule only with Mohannad's yes.
- Neon has read_file but no tool to list or search, hence the read-only rule.
- Commit messages with brackets, `$` or backticks are refused: the prompt asks for plain words.
- The git deny rules match only the git subcommand (`git push`, `git config`, ...), not words inside a commit message (agent-village's first rules refused "Add ... tool configs").
- New installs aren't on the Claude app's PATH until the app restarts: add the tool's folder to PATH in the command before running agy.
- Always run the dev command yourself before pushing: in agent-village Neon's dev launcher called a program that wasn't there, and only the visual check caught it.
- When a ticket must touch a protected file (for example one new script in package.json), say so in the issue and give Neon a one-line exception in its prompt. Otherwise its Rules forbid it.
- `git worktree remove` can fail with "Directory not empty" because of node_modules: delete the leftover folder after checking it is the ticket's worktree.
- Neon stops on real design gaps and lists options. Open the pull request with `needs-decision` and the options, explain them to Mohannad with a recommendation, and give him one paste-ready "Record a decision, nothing else: ..." message for `design.ps1`. Then merge the updated docs into the pull request branch, send Neon back, remove the label and push (only a push restarts review).
- Give Neon this project's known pitfalls in its prompt as they turn up. Record them here.

## Lessons from math-toys (built in above)

- Neon picks package versions from its training, one or two majors old (the scaffold first used Vite 6, Vitest 3, ESLint 9 and TypeScript 5, and Vitest 3 carried critical npm audit advisories). Run `npm outdated` and `npm audit` in the worktree before pushing, and name the current major versions in the prompt of any ticket that adds packages. TypeScript stays below the newest version typescript-eslint supports (6.0 in December 2026).
- After a version bump, the old `package-lock.json` makes `npm install` fail with ERESOLVE. Neon can't delete files, so Claude removes `package-lock.json` and `node_modules` in the worktree first.
- When an npm command fails, Neon tries to read npm's log in AppData, outside its folder. That read is refused and ends the run. The prompt says: never read files outside your folder, the terminal error is enough.
- `npm ci` on npm 11 warns that esbuild's install script isn't approved (allowScripts). Vite builds and tests still work.

## Still to confirm in this repo

- Confirmed 2026-12-13: Node 26.15.0 and npm 11 in PowerShell; the scaffold ran end to end with `npm.cmd` and the allow rules; Playwright's Chromium was already installed on this PC, so Neon ran the browser tests itself.
- A switch mid-ticket in each direction.
