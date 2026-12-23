# Word list

One word per idea. Use the word in the first column; never the words in "Do not use". `tools/style_check.py` in the workflow kit checks the kit's own files against this list. Add a word only when two files disagree or a new thing appears, and remove one when the thing it names goes away.

| Word | Means | Do not use |
|---|---|---|
| Mohannad | the architect: designs, decides, approves, and the only one who merges into main | the user, the owner |
| design partner | the agent that writes `docs/` and CLAUDE.md's project sections (`.claude/agents/design-partner.md`) | design agent, designer |
| design session | a session with the design partner, started with `design.ps1` | design meeting |
| coordinator | the Claude Code Project's main conversation: plans threads and starts them | manager, project conversation, lead |
| thread | a Claude Code Project worker that builds one ticket in the cloud and opens one pull request | cloud session, subagent, implementer |
| fallback worker | a worker started by `/dispatch-workers` when Projects is unavailable (`workflow/worker.md`) | (use only for that fallback) |
| Neon | Gemini 4 Neon, the other builder, when Mohannad chose it for a project (`workflow/neon.md`) | Gemini, Antigravity (those are the maker's names for the tool) |
| reviewer | the two reviewer routines (`workflow/reviewer-routine.md`) | review bot, review agent |
| consultant | Mohannad's local Claude session for one project | helper, assistant |
| session | only with a word in front: design session, consultant session, an ordinary `claude` session | session (alone) |
| ticket | the GitHub issue a thread builds ("issue" is fine for GitHub's own pages and commands) | task, story, job |
| feature doc | `docs/features/<file>.md`: the goal, numbered acceptance criteria and Screens | spec, design doc |
| acceptance criteria | the numbered checks in a feature doc; each needs a test | requirements |
| milestone | one feature's work, built on its milestone branch | sprint, phase |
| milestone branch | `milestone/<slug>` (a small fix: `milestone/small-<slug>`) | feature branch (that is a thread's own branch) |
| small fix | the short path for one ticket within the small-fix limits (workflow/README.md) | hotfix, quick fix |
| gate 1 / gate 2 / gate 3 | Mohannad approves the plan / merges the milestone into main / deploys | |
| milestone close | the design partner archiving the milestone's decisions before gate 2 | wrap-up |
| decisions log | `docs/decisions.md`; its "Rules in force" list is what applies | decision record |
| 101 guide | `docs/guide.html`, published with `/publish-guide` | readme page |
| merge workflow | `.github/workflows/merge-reviewed.yml` ("Merge reviewed PRs") | merge bot, auto-merge |
| CI | the workflow named `CI` with the job `test` | the pipeline |
| Codex review | the required second-model review at gate 2 (`/finish-milestone <slug> codex`) | Codex check |

## Exact strings

Scripts read these. Copy them word for word.

- Labels: `reviewer-approved`, `changes-requested`, `needs-decision`
- The first line of every reviewer comment: `Reviewer: approved at <sha>`, `Reviewer: changes-requested at <sha>`, `Reviewer: needs-decision at <sha>` (`<sha>`: the first 7 characters of the pull request's head commit)
- The milestone pull request title: `Milestone N: <name>`
- Skipping the Codex review: `skip Codex for this milestone` (only Mohannad writes it)
