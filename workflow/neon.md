# Neon: the other builder

Who builds a project's tickets is Mohannad's choice, made once: the first Claude session in a new project asks him, and writes the answer to `workflow/builder.json`.

- **Threads** (the default): as `workflow/README.md` describes.
- **Neon:** Gemini 4 Neon, through Google's `agy` command line on his Google AI Pro plan. It runs on his PC and saves Claude usage. Claude plans, runs it, checks its work and opens the pull requests (`.claude/skills/dispatch-neon/SKILL.md`).

Everything after the pull request is the same: the reviewer, CI, the merge workflow, the Codex review at gate 2 and Mohannad's merge into main. No other outside agent builds in his repos.

## What Mohannad does

He approves the plan, answers design questions and merges into main. He asks for anything else in his own words; there is no command to remember. Claude goes from ticket to ticket while the PC is on and the session is open. After a break, "continue" is enough.

Claude switches a ticket to itself when Neon can't do it (it failed twice, its weekly limit is nearly used up, or it needs a tool Neon can't use), and says so in one line. Mohannad can switch a ticket or the whole project at any time by asking.

## What keeps it safe

- `neon.cjs` writes Neon's rules and permissions for each run. A command on no allow rule is refused, and one refusal ends the whole run with an empty answer.
- Neon works in its own worktree with no push address, a dead GitHub token and no saved GitHub sign-in. Claude checks the commits, runs the tests and pushes.
- It never changes the docs, the workflow files, or the tools and checks that grade its work.
- The issue text goes straight to Neon, so `neon start` only takes issues Mohannad's account wrote.
- **The limit of this:** Neon may run the project's own programs (tests, build scripts), and those can do what any program on this PC can do. Never put real keys in its worktree, and never use it for a ticket that needs them.

## Google's rules

- Allowed (Antigravity's terms and FAQ, checked 2026-12-18): running the unmodified `agy` in headless mode, also as a tool of another AI tool such as Claude Code.
- Not allowed: using its sign-in in other software, changing it, using it as a model for another agent's own loop, or sharing the account.
- Google still suspended some accounts for this kind of use by mistake in November and December 2026. A suspension stops Antigravity only, not the Google account. If it happens: start no run in any project, let Claude build instead, tell Mohannad, and he sends Google's appeal form once. The form says a second violation is permanent.
- On his PC, once: telemetry off in the Antigravity app (while it's on, Google may use his code to improve its products) and extra AI credits off.
- All projects share one weekly limit. One ticket uses about 1 to 2% of it.

## The project file

`workflow/builder.json` holds his choice and, for Neon, what differs per project. Claude fills in the rest when it plans the first milestone, and shows him the lines with the plan.

```json
{
  "builder": "neon",
  "chosen": "2026-12-18: Neon for this one",
  "tools": ["npm", "npm.cmd", "node"],
  "denyWords": ["wrangler"],
  "protected": ["eslint.config.*", "tsconfig*.json", "vite.config.*", "vitest.config.*"],
  "packageJson": true,
  "libraries": "react, react-dom",
  "prepare": ["npm ci"],
  "handCheck": "If the ticket changes a screen: run npm run dev and compare it with docs/design.md, in light and dark and at phone width.",
  "rules": ["Keep the import boundaries in CLAUDE.md."],
  "parallel": false
}
```

- `builder`, `chosen`: `threads` or `neon`, the date and Mohannad's own words. Only his words change them.
- `tools`: the programs CLAUDE.md's commands use, and nothing else. On this PC add the `.cmd` name too: PowerShell's script policy blocks plain `npm` and `pnpm`.
- `denyWords`: words that must never appear in a command, such as a deploy tool.
- `protected`: the files that grade Neon's work: lint, type check, test and build settings, and checking scripts. `docs/`, `.github/`, `.claude/`, `workflow/`, CLAUDE.md, `.env*` and the ignore files are always protected.
- `packageJson`: true also protects the `scripts` and `engines` blocks.
- `handCheck`: what CI can't see: a screen, a game in Roblox Studio, a phone. Claude does it before the pull request opens, because the merge workflow doesn't wait for it.
- `rules`: extra lines for Neon's prompt. Add a project's pitfalls here as they turn up.

## Known pitfalls

- Neon picks library versions from its training, one or two majors old. In a ticket that adds libraries, name the current versions, and run `npm outdated` and `npm audit` before you push.
- After a version bump, `npm install` can fail on the old lock file. Neon can't delete files: Claude deletes `package-lock.json` and `node_modules` in the worktree first.
- Neon can't install Playwright's browser. Put `npx playwright install chromium` in `prepare`.
- Neon says a command works when it only started. Run the dev command yourself.
- A tool installed while the Claude app is open isn't found until the app restarts.
