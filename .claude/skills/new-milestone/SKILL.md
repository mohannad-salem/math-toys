---
name: new-milestone
description: Creates milestone/<slug> from the latest main with the design docs committed on it, after checking the feature doc has numbered acceptance criteria. Run only when Mohannad asks, in an ordinary claude session (not design.ps1).
argument-hint: <slug> [small]
disable-model-invocation: true
---

You are helping Mohannad start a milestone. The arguments are: $ARGUMENTS. The first is the slug.

**Small fix** (the second argument is `small`; limits in workflow/README.md, "Small fixes"): the branch is `milestone/small-<slug>`. Skip checks 5, 6 and 6b (a small fix needs no feature doc). If docs changed (a decision line), commit them as below; if nothing changed, push the branch with no new commit. In step 4, give him this to paste into the Claude Code Project, with the ticket text the consultant drafted (expected behaviour, one thing it must not do, the command that proves it): `Small fix on milestone/small-<slug>: <ticket>. Start one thread now; no plan step. When it has merged, give me one next step: /finish-milestone small-<slug> codex.` In a Neon project, make the ticket an issue yourself and build it instead (`.claude/skills/dispatch-neon/SKILL.md`, section 2).

This replaces the six manual commands in workflow/README.md, step 2. You only touch git locally and push one new milestone branch. You never push to main, never force push, and never commit anything outside `docs/`, `CLAUDE.md` and `workflow/builder.json` (who builds).

If you cannot run shell commands (for example this is a design partner session), stop and tell him to exit and run `claude` in the repo root instead.

## 1. Check (read-only), and stop at the first problem

1. Slug: if it is empty, ask for one. It must be lowercase letters, digits and hyphens only, for example `user-login`. If it isn't, suggest a fixed version and wait.
2. You are at the repo root (`git rev-parse --show-toplevel`) and `origin` exists.
3. The branch does not exist yet: `git ls-remote --heads origin milestone/<slug>` prints nothing, and `git branch --list milestone/<slug>` prints nothing. If it exists, stop: the milestone was already started.
4. Uncommitted changes: `git status --porcelain`. Every changed or new path must be under `docs/` or be `CLAUDE.md` or `workflow/builder.json`. If anything else is changed, list it and stop; he decides what to do with it.
5. There is something to commit: at least one changed path under `docs/`. If nothing changed, stop and tell him to run the design session first (`powershell -ExecutionPolicy Bypass -File design.ps1`).
6. Look and guide: `docs/design.md` and `docs/guide.html` exist and no longer contain `TODO`. If either is missing or unfilled, stop: the design partner writes them in the project design session (or drafts them from the app, for an existing project).
6b. Feature doc: find the new or changed file(s) under `docs/features/` (not README.md). There must be one. Read it and check it has a line starting with `Acceptance criteria` followed by numbered lines (`1.`, `2.`, or lettered ones like `19b.`). If there is none, or no numbered criteria, stop and tell him to finish it with the design partner.
7. Whether real CI is set up yet: `git grep -q "CI is still the placeholder" origin/main -- .github/workflows/ci.yml` succeeds while main still has the kit's placeholder step. (Avoid `git show origin/main:<path>`: Git Bash rewrites that argument.) Remember the answer for step 4. (Don't judge this by commit messages: a project that adopted the kit late can have real CI before its first `Milestone` merge.)
8. Protection on main: `gh api "repos/{owner}/{repo}/rules/branches/main" --jq '[.[].type] | join(" ")'` must include `pull_request` and `non_fast_forward`. If it prints nothing or misses either, stop: main is not protected, so a thread could push straight to it. Point him to SETUP.md, section 3 (`protect-main`); on a private repo this needs GitHub Pro.
8b. Public repo only (`gh repo view --json visibility -q .visibility` is `PUBLIC`): `for id in $(gh api "repos/{owner}/{repo}/actions/policies" --jq '.policies[] | select(.enforcement == "active") | .id'); do gh api "repos/{owner}/{repo}/actions/policies/$id" --jq 'select(.rules | tostring | contains("pull_request_target")) | .id'; done` must print an id. Otherwise stop and point him to the policy in SETUP.md, section 3.
9. Protection on milestone branches: run the same command for `milestone/<slug>`. If `non_fast_forward` is missing, warn that the `protect-milestones` ruleset isn't set up (SETUP.md, section 3), then carry on.

## 2. Show the plan and wait

Show him, in plain words:
- the branch: `milestone/<slug>`, created from the latest main
- the files that will be committed (from step 1.4)
- the feature doc and how many acceptance criteria it has
- the commit message: `Design docs for <slug>`

Ask "Go ahead?" and wait for a clear yes. Pushing creates the branch on GitHub.

## 3. Create, commit, push

Run these one at a time, and stop and explain at the first error (do not retry with different flags):

```
git switch main
git pull --ff-only
git switch -c milestone/<slug>
git add docs CLAUDE.md
git commit -m "Design docs for <slug>"
git push -u origin milestone/<slug>
```

- If `workflow/builder.json` changed, add it too: `git add workflow/builder.json`.
- `git switch main` carries the uncommitted docs along. If git refuses because they would be overwritten, stop and explain; nothing has been changed yet.
- If `git pull --ff-only` fails, main has diverged locally. Stop; never reset or force anything.
- Do not add co-author or "generated with" lines. The repo's `.claude/settings.json` already keeps them out.

## 4. Verify and hand over

1. `git ls-remote --heads origin milestone/<slug>` shows the branch.
2. `git log -1 --format="%an <%ae> | %(trailers:key=Co-authored-by)"` shows Mohannad, with nothing after the `|`. If there is a co-author line, tell him straight away and do not try to rewrite the commit.
3. Tell him the next step, with the exact text to paste:
   - CI still the placeholder (from step 1.7): the real CI comes before any thread. See SETUP.md, section 7, step 3.
   - `workflow/builder.json` says `neon`: there is nothing to paste. Carry on yourself with the plan (`.claude/skills/dispatch-neon/SKILL.md`, section 1).
   - Otherwise: paste into the Claude Code Project: `Plan docs/features/<file>.md on milestone/<slug>. When the last thread has merged, give me one next step: /finish-milestone <slug> codex. Migrations, builds and the hand test come after it.`
