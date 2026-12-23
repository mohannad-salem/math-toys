---
name: dispatch-neon
description: How Claude builds a project's tickets with Gemini 4 Neon (Google's agy CLI), in projects where Mohannad chose Neon. Plans, builds, checks, opens the pull requests and carries on to the next ticket.
argument-hint: [<issue>]
disable-model-invocation: true
---

For projects where `workflow/builder.json` says `"builder": "neon"`. Mohannad asks in his own words ("build it", "continue", "let Claude do this one"); you do these steps. Read `workflow/neon.md` first. If an issue number was given ($ARGUMENTS), build only that one.

`neon` below means `node .claude/skills/dispatch-neon/neon.cjs`, run from the main clone. It prints `STOP: <reason>` when something is wrong. Fix the cause if it is yours to fix; otherwise tell Mohannad the reason and what you suggest. Never get around a STOP.

**Never** merge, target main, push from a ticket's worktree, give Neon a GitHub token or a keys file, or run `agy` in any way other than `neon run`.

**Ask Mohannad only for:** the plan (gate 1), a design question, a new library, a change to what Neon may run or change, commits that name someone else as the author, and money. Do everything else yourself and tell him in a line.

## 1. Plan

1. Complete `workflow/builder.json` from CLAUDE.md, docs/architecture.md and the tool files in the repo, as `workflow/neon.md` describes ("The project file").
2. Follow `.claude/skills/plan-feature/SKILL.md`. Show the new lines of the project file with the plan. His yes to the plan covers both, and covers building all of its tickets.

## 2. Build the tickets, one after another

Take the open `ready` tickets of the milestone whose dependencies are merged, lowest number first. For each one:

1. `neon start <issue>`. Add `--scaffold` for the scaffold ticket, and `--allow <path>` for a protected path that the ticket itself says it must change. Then run the project file's `prepare` commands in the new worktree.
2. `gh issue edit <issue> --remove-label ready --add-label in-progress`. Then build it: `neon run <issue>` in the background, or Claude (section 3).
3. When Neon ends, read its answer. A refused command: add a hint with `neon fix <issue> --text <file>` and run again. A design question: section 4. A suspension: "Google's rules" in `workflow/neon.md`, then Claude builds the rest.
4. `neon check <issue>`. Then run every install, lint, type check and test command in CLAUDE.md in the worktree yourself, a new test command under `timeout`. Send failures back with `neon fix <issue> --text <file>`.
5. Do the project file's `handCheck`, before the pull request: the merge workflow merges as soon as the reviewer approves and CI passes. Ask Mohannad only for what you can't check yourself.
6. Push from the main clone: `git push -u origin <branch>`. Open a normal pull request into `milestone/<slug>` with `.github/pull_request_template.md`: each acceptance criterion and how it is met, the test and lint summary lines, what was checked by hand, and `Closes #<issue>`.
7. `neon wait <issue> --pr <PR>` in the background. It ends when something happens:
   - **merged:** clean up (section 5), then start the next ticket.
   - **changes-requested:** `neon fix <issue> --pr <PR>`, build, steps 3 to 5, then push once. After 3 rounds on one pull request, stop and tell Mohannad what it is stuck on.
   - **needs-decision:** section 4.
   - **anything else:** look at the pull request and tell him what you found.

When every ticket is merged, tell him the milestone is ready for gate 2.

One ticket at a time, unless the project file says `"parallel": true` and the tickets touch different files. If the session ended in the middle, `git worktree list` and the `in-progress` tickets show where to carry on.

## 3. When Claude builds instead

Switch by yourself when Neon failed the same ticket twice, when `agy usage` shows less than 20% of the weekly limit left, when Google suspended the account, or when the ticket needs a tool Neon can't use. Switch when Mohannad asks. Tell him in one line which ticket and why.

Nothing moves: the worktree, the branch and the prompt stay. Start one subagent on Sonnet with: "Work only in <worktree>. Follow <the prompt file> exactly." Then carry on at step 4. The next ticket goes back to Neon when the reason is gone.

If he wants the whole project to use threads, or Neon, from now on: change `builder` and `chosen` in `workflow/builder.json`. A ticket in progress finishes as it is.

## 4. Design questions

Explain the question to Mohannad in plain words with the options and your recommendation. If there is code worth reviewing, open the pull request with `needs-decision`. The answer must reach docs/decisions.md through a design session. Then merge the milestone branch into the ticket's branch, send the decision with `neon fix <issue> --text <file>`, remove the label and push: the reviewer skips a push while the label is on.

## 5. Clean up

`git worktree remove "<worktree>"`, `git branch -D <branch>`, `git fetch --prune`. If the folder isn't empty because of `node_modules`, check that it is this ticket's worktree, then delete it. Close the issue: `gh issue close <issue> --comment "Done in #<PR>"` ("Closes #N" only works on merges into main).
