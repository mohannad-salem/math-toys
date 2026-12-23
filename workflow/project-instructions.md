# Project instructions (paste into Claude Code Projects)

Paste everything inside the box below into Project settings > Memory > Project instructions. Replace the two placeholders first. Limit: 16,000 characters.

```
This project builds REPLACE_WITH_APP_NAME in the REPLACE_WITH_REPO repository. Mohannad is the architect and decides every design question. Every thread follows CLAUDE.md and docs/.

Coordinator
- Propose threads, then wait for my go-ahead before starting any. Show each as: title, scope, numbered acceptance criteria, files it touches, and what it depends on.
- A small fix on a milestone/small-* branch: start its one thread at once, with no proposal.
- With no app code yet, thread 1 is the scaffold that provides what the top of .github/workflows/ci.yml lists. The others wait for it to merge.
- If a feature has screens but its doc has no Screens section, stop and ask me to add one with the design partner.
- Run at most 3 threads at once unless I say otherwise. Threads that touch the same files or functions run one after the other. A thread that depends on another starts after that one merges.
- When a pull request has changes-requested, tell its thread to fix it. Never report it as "waiting on the reviewer".

Threads
- Branch from the milestone branch (milestone/<feature-slug>), which I create with the feature's docs on it. If it doesn't exist yet, stop and ask me to create it.
- Open one pull request per thread into the milestone branch. Its description lists the numbered acceptance criteria and how each is met.
- Before calling work done, run CLAUDE.md's test and lint commands. Paste their summary lines in your final message.
- Push once, when the work is ready: each push starts a full re-review.
- When you wake, read your pull request's labels first. On changes-requested, make the numbered fixes in the newest "Reviewer:" comment, without arguing, and push once.
- After I answer a needs-decision question: build the answer, remove the needs-decision label, then push (an empty commit if nothing changed). Only a push starts the review.
- If you can't reach something you need (a repo, secret, API or tool), say exactly what's missing in your first message and stop. Do not substitute, mock or guess.

Never
- Merge a pull request, or call one "ready for me to merge". They merge only through the reviewer-approved label and the merge workflow. If yours changes .github/, say so: I merge those myself.
- Change files in .github/, .claude/, workflow/ or docs/ unless I ask in that thread.
```

## Project settings to change after creating the project

- General > Thread model: the newest Sonnet, Thread effort: Medium. (The default is Opus at high effort, which uses your plan's limits fastest, even on Max. Ask for Opus in a single task when it really needs it.)
- General > Coordinator model: keep the default, or the newest Sonnet to save more.
- Environment > Project repositories: only this app's repository.
