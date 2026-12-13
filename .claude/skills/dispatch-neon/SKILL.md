---
name: dispatch-neon
description: Starts Gemini 4 Neon (Antigravity's agy CLI) on one approved GitHub issue in its own worktree, checks its commits, then pushes and opens the pull request. Also "fix <PR>" to send the reviewer's fixes back to Neon, "to-claude <issue>" to hand a ticket to a Claude thread, and "clean <issue>" after a merge. Run only when Mohannad asks.
disable-model-invocation: true
---

This project is hybrid: each ticket is built by Neon (label `builder-neon`) or a Claude thread (label `builder-claude`). Read `workflow/neon.md` first: it has the flow, the switch rules, the prompt Neon gets, and the limits. You coordinate; you never write the ticket's code yourself.

Arguments: `<issue>` (build with Neon), `fix <PR>` (reviewer fixes), `to-claude <issue>` (switch to a Claude thread), or `clean <issue>` (after the merge). Paths below: `REPO` = this repo's root, `WT` = `<REPO>/../math-toys-worktrees/<issue>`.

## Before any run

1. `agy --version` and `agy usage`. If agy is missing or signed out, or the quota is low, stop and tell Mohannad (a low quota is a reason to offer `to-claude`).
2. Neon's permission rules come only from `<REPO>/workflow/neon-agy-settings.json`, passed with `--settings` on every run (they apply to that run only; agy's global settings file stays untouched, and you never edit it). Check that file allows every command CLAUDE.md lists for tests and lint. If one is missing, show Mohannad the line to add and stop.
3. `node --version` (26 or later, as `.nvmrc` says) and `npm.cmd --version` work in PowerShell (Neon runs its commands there, and PowerShell's Restricted policy blocks plain `npm`). If not, stop and tell Mohannad what to install. A tool installed since the Claude app started isn't on its PATH yet: add its folder to PATH in the agy command.
4. Once per clone: `git config extensions.worktreeConfig true`.

## Build `<issue>`

1. `gh issue view <issue>`: it must be open, labelled `ready`, in a milestone `<slug>` whose dependencies are merged. If it is labelled `builder-claude`, ask Mohannad whether to switch it to Neon (then swap the label). Otherwise stop and say why.
2. Base: `origin/milestone/<slug>`, or, when a Claude thread pushed a branch for this ticket and opened no pull request (workflow/neon.md, "Switching a ticket"), that branch. `git fetch origin`, then `git worktree add -b feat/<issue>-<short-name> "<WT>" <base>` (with a thread's branch, reuse its name instead of `-b`).
3. In the worktree: `git -C "<WT>" config --worktree remote.origin.pushurl "no-push://neon-cannot-push"`.
3b. If the base already has `package.json` (every ticket after the scaffold): in the worktree run `npm ci`, then `npx playwright install chromium`, so Neon's browser tests can run (Neon can't run npx).
4. Write the prompt from `workflow/neon.md` with the brackets filled to a file in your scratchpad (add the scaffold line only for the scaffold issue; add a one-line exception if the issue says it must touch a protected file). Run Neon in the background from inside the worktree, with a dead GitHub token:
   `cd "<WT>" && GH_TOKEN=neon-has-no-github-access agy -p "$(cat <prompt file>)" --settings "<REPO>/workflow/neon-agy-settings.json" --model gemini-4-neon-medium --mode accept-edits --print-timeout 45m --output-format json > <scratchpad>/neon-<issue>.json`
5. `gh issue edit <issue> --remove-label ready --add-label in-progress`. Tell Mohannad it started.

## When Neon finishes

1. Read its final message. An empty `response` means a refused action ended the run: read `denied_actions` in the JSON, and tell Mohannad what Neon tried (add an allow rule only with his yes). If it stopped on a missing tool or a design question, tell Mohannad (a design question goes to a design session; open the PR with `needs-decision` and the options only if there is code worth reviewing).
2. Check the new commits: `git -C "<WT>" log <base>..HEAD --format="%h %an <%ae>%n%B"`. Every author must be Mohannad, with no `Co-authored-by`, "Generated with", Antigravity, Gemini or AI line. If one breaks this, push nothing: show Mohannad the lines Neon added and ask whether to squash the work into one clean commit (`git -C "<WT>" reset --soft <base>` then one `git commit`), so `workflow/neon.md` can be updated.
3. Check `git -C "<WT>" diff --stat <base>..HEAD` touches no protected path from `workflow/neon.md` (for the scaffold, read each new tool file, the budget check script and the scripts and engines blocks line by line instead). Check any `package.json` dependency it adds is allowed by the library rule in `workflow/neon.md`. If not, stop and tell Mohannad.
4. Run every CLAUDE.md command in the worktree yourself, as CI does: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run check:budget`, then `npx playwright install chromium` and `npm run test:e2e`. Run a test command that is new in this ticket under `timeout` first. If they fail, send the failures back to Neon (as in "fix", with the failure output as the fixes) once; if they still fail, tell Mohannad and offer `to-claude`.
4b. If the issue changes anything on screen, run `npm run dev` in the worktree and check it in the built-in browser against docs/design.md, docs/mockups/direction-3-museum-exhibit.html and the issue's screen states: light and dark, desktop and phone width, the toy animating, no console errors. Send problems to Neon as in "fix". Push only after it looks right. Stop the dev server afterwards.
5. Push from the main clone (the worktree cannot push): `git -C "<REPO>" push -u origin feat/<issue>-<short-name>`.
6. `gh pr create --base milestone/<slug> --head feat/<issue>-<short-name> --title "<issue title>" --body-file <file>`, using `.github/pull_request_template.md`: the numbered acceptance criteria and how each is met, the test and lint summary lines, `Closes #<issue>`, and "Built by Gemini 4 Neon; checked and opened by Claude." Normal, not draft. No co-author or "Generated with" lines.
7. Report to Mohannad in two lines: the PR link and anything the reviewer should look at.

## fix `<PR>`

1. `gh pr view <PR> --json labels,headRefName,body,comments`. Act only on `changes-requested`, and only on a pull request whose body says "Built by Gemini 4 Neon" (a Claude thread fixes its own). Take the numbered fixes from the newest comment starting with "Reviewer:".
2. Run Neon in the same worktree as in Build step 4, with this prompt: "Make exactly these reviewer fixes, without arguing, then run CLAUDE.md's test and lint commands and commit. Same rules as before: <the Rules list from workflow/neon.md>. Fixes: <numbered fixes>".
3. Then "When Neon finishes" steps 1 to 5 (one push: every push starts a full re-review). Comment on the PR: "Fixes pushed: <one line each>."

## to-claude `<issue>`

1. If a Neon run for this issue is still going, stop it first.
2. If the worktree has commits worth keeping, run "When Neon finishes" steps 2 and 3 on them. If they pass, push the branch from the main clone (no pull request). If not, or nothing is worth keeping, `git worktree remove --force "<WT>"` and `git branch -D feat/<issue>-<short-name>`.
3. `gh issue edit <issue> --remove-label builder-neon --add-label builder-claude`, and make sure it is labelled `in-progress`.
4. Give Mohannad the paste line from `workflow/neon.md` ("Starting a ticket", Claude thread), with "continue on branch feat/<issue>-<short-name>, which has Neon's start" added if you pushed it.

## clean `<issue>`

After the PR has merged: `git worktree remove "<WT>"` (if it fails with "Directory not empty", check the folder is this ticket's worktree, then delete it), `git branch -D feat/<issue>-<short-name>`, `git fetch --prune`. Close the issue if it is still open: `gh issue close <issue> --comment "Done in #<PR>"`. (For a ticket a Claude thread built, only close the issue.)

## Never

Merge anything, target main, push from the worktree, give Neon a GitHub token, run two Neon tickets that touch the same files at once, run Neon and a Claude thread on one ticket at once, or let Neon deploy, run wrangler, docker or call any outside service.
