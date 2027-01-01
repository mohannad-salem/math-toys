# How the workflow runs

Mohannad is the architect. Agents do most of the building. Mohannad signs off at two gates: plan and milestone. If the app gets deployed somewhere, he also signs off on each deploy (an optional third gate).

Threads and their coordinator run in a Claude Code Project: the coordinator is the Project's main conversation, and each thread builds one ticket in the cloud. Cloud threads read CLAUDE.md but not .claude/settings.json, hooks or skills, so their rules live in the project instructions (workflow/project-instructions.md) and in CLAUDE.md. The real protection for `main` is the GitHub ruleset, not the instructions.

You don't need to remember the commands on this page. Tell your consultant (an ordinary `claude` session in the repo) what you want in your own words; it runs the command, or finds out how. It stops for you only at the gates, for design questions, and for what only you can do (signing in, merging into main).

**Who builds:** the first session in a new project asks you, and keeps your answer in `workflow/builder.json`. This page describes threads. If you chose Neon, workflow/neon.md replaces steps 3 to 5 and the fixing in step 6.

## The loop for one feature

1. Design (you + design partner, local): start a design session with `powershell -ExecutionPolicy Bypass -File .\design.ps1`. It writes the feature goal with numbered acceptance criteria in docs/features/.
2. Milestone branch (you): run `/new-milestone <slug>` in an ordinary `claude` session, or create it by hand from the latest main and push the docs to it:
   `git switch main`, `git pull`, `git switch -c milestone/<slug>`, `git add docs CLAUDE.md`, `git commit -m "Design docs for <slug>"`, `git push -u origin milestone/<slug>`.
   (First milestone only: also put the real CI on this branch before any thread starts; see SETUP.md section 7, step 3.)
3. Plan (coordinator): in the Project's main conversation, say "Plan docs/features/<file>.md on milestone/<slug>." It proposes threads in a Suggested threads list.
4. Gate 1 (you): answer the plan's open questions in a design session first, so they land in docs/decisions.md. Ask for changes until the plan is right, then click the arrow on each suggestion, or the button that starts all of them. At most 3 at a time; threads touching the same files go one after the other.
5. Build (threads, cloud): each thread branches from the milestone branch and opens one normal (not draft) pull request into it. They keep going with your laptop closed. Track them in the Overview pane.
6. Review (reviewer routines, cloud): one fires when a pull request is opened and a second when commits are pushed; they set exactly one of `reviewer-approved`, `changes-requested`, or `needs-decision`, and each comment starts with a line such as `Reviewer: approved at 1a2b3c4`. If two reviews of the same commit disagree, the cautious one wins: that commit is never merged. On `changes-requested`, a comment from github-actions tells the thread to fix the reviewer's comments. If a thread still does nothing, paste "TN: address the reviewer's numbered fixes on PR #N: ..." (with the fixes) into the project. If a thread says a commit, push or pull request was refused, or asks you to add allow rules: first tell it to remove co-author, "Generated with" and session-link lines from its commit message and try again. Do not loosen its permissions for this.
7. Merge into the milestone (GitHub Actions): a pull request into a `milestone/` branch is squash merged automatically once it is labelled `reviewer-approved` and CI has passed on the same commit. A new push removes the label until it is re-reviewed. After each merge, CI runs on the milestone branch to test the combined code, unless the pull request's own run already tested exactly that code (the merge commit then shows a green "CI already passed" status).
8. Decisions: a `needs-decision` thread shows under Waiting on you. Open a design session, answer it, commit and push the updated docs to the milestone branch, and reply in that thread. The thread builds the answer, removes the label and pushes (an empty commit if nothing changed): only a push starts the review.
9. Gate 2 (you): when the last thread has merged and CI is green, run `/finish-milestone <slug> codex` in an ordinary `claude` session. It is required: Codex reviews the finished code cold, Claude checks each serious finding, you decide disagreements, and confirmed ones become fix tickets; it runs again after fixes. Then run a design session and ask for "milestone close for <slug>" (it logs the plan answers and archives the milestone's decisions so docs/decisions.md stays short; push the docs), then `/finish-milestone <slug>` (it runs the checks, helps with the hand-test, and writes the pull request body). By hand: run the Codex review as that skill's section 0 says, check the latest CI run on the milestone branch passed, hand-test it (run the app and click through it), follow "Gate 2 by hand" below, then squash merge `milestone/<slug>` into main yourself, reading the commit message box first and deleting any `Co-authored-by` line. The PR shows BLOCKED until the `test` and `authorship` checks pass.
10. Optional gate 3 (you): only if the app is deployed somewhere. Deploy when you are satisfied with how it looks wherever it is tried first (a staging copy, if you have one).
11. Before the first public release (a store or a public site), and after big changes: run `/release-check` in an ordinary `claude` session. It checks security, privacy, store rules and costs, and lists what you must check yourself.

## Gate 2 by hand

`/finish-milestone` runs these for you. Without it:

- [ ] The Codex review ran on the final code and every serious finding is fixed, rebutted or decided (only you can skip it)
- [ ] The milestone's tickets are closed, or the pull request body closes them
- [ ] The last commit on `milestone/<slug>` is green: a passed CI run, or "CI already passed"
- [ ] Hand test (or, if docs/decisions.md says one hand test before release, its steps are on that list): run the app for real and click through it with a written script; check the stored data. Tests alone have missed a crash on first start
- [ ] Every changed screen in light and dark and at phone width matches docs/design.md
- [ ] Skim changes under `.github/`, auth code and the example env file (no real secrets)
- [ ] The design partner's milestone close ran, so docs/decisions.md keeps only one-line rules, and docs/guide.html is updated
- [ ] The pull request body says plainly what you did not test by hand
- [ ] `test` and `authorship` pass on the pull request into main. Merge with Squash and merge (message = pull request title); read the message box first and delete any `Co-authored-by` line
- [ ] Afterwards, `git log origin/main --format="%h %an <%ae> | %(trailers:key=Co-authored-by)"` shows only you, with nothing after the `|`. Then run `/publish-guide`

Gate 3 (deploy, optional): check it wherever it is tried first (a staging copy, if you have one), and deploy only after you say so.

## Small fixes

A shorter path for one ticket: a CSS fix, a wording change, a missing check. It keeps the branch, the thread, the reviewer, CI, the merge workflow, the Codex review and your merge.

- Limits, checked by the merge workflow (it runs from main, so a pull request can't change them): at most 5 files and 200 changed lines (lock files not counted), at least one test file, and no protected path: `.github/`, `.claude/`, `CLAUDE.md`, `workflow/`, `docs/`, migrations. A project adds its own protected paths in `workflow/small-fix-protected.txt`, one `grep -E` pattern per line (for example `^src/auth/`). If a pull request breaks a limit, the merge workflow refuses it: make it a normal milestone.
- No design session and no feature doc. If the fix changes a rule, the design partner logs one decision line first.
- Steps:
  1. The consultant drafts the ticket in 3 lines: expected behaviour, one thing it must not do, and the command that proves it.
  2. Run `/new-milestone <slug> small` in an ordinary `claude` session. It creates `milestone/small-<slug>` and gives you the text to paste into the Project.
  3. The coordinator starts one thread with no plan step. Review, CI and the merge run as usual.
  4. Run `/finish-milestone small-<slug> codex`, then `/finish-milestone <slug> small`, then merge into main yourself.
- Not for: a new screen, a data model or security change, or anything with an open design question.

## Rules for one folder

Every agent reads CLAUDE.md on every run, so keep its project sections short (about 2,000 characters). A rule that only matters in one folder goes in `.claude/rules/<area>.md` with a `paths:` list at the top; Claude loads it only when it reads or edits a matching file, in local sessions and in threads alike. For example `.claude/rules/backend.md`:

```
---
paths:
  - "backend/**"
---
- Every query on user-owned data filters by the signed-in user.
```

Your consultant sets these up: the design partner can't edit `.claude/`.

## Labels

| Label | Meaning |
| --- | --- |
| `reviewer-approved` | Passed review; the merge workflow merges it once CI passes. Removed automatically by any new push |
| `changes-requested` | Reviewer found fixable problems |
| `needs-decision` | A design question only Mohannad can answer; the reviewer skips the PR until it is removed |
| `ticket`, `ready`, `in-progress` | Used by the fallback commands (`/plan-feature`, `/dispatch-workers`) and in Neon projects |

Only the reviewer sets `reviewer-approved` and `changes-requested`. Threads never do.

## Watching progress

- The project's Overview pane: Ready for review, Waiting on you, Working
- Desktop notifications from the Claude desktop app (signed in to your own account)
- GitHub mobile app for pull requests
- The repo's Actions tab: "Merge reviewed PRs" says in its log why a pull request was or wasn't merged

## Fallback

If Projects is ever unavailable, the fallback commands still work: `/plan-feature` and `/dispatch-workers` in a terminal Claude Code session, with workers following workflow/worker.md.
