# Project guide for Claude

Read this first in every session.

## The project

- Product brief: docs/brief.md
- Architecture: docs/architecture.md
- Data model: docs/data-model.md
- Look and feel: docs/design.md. Every screen follows it; mockups are in docs/mockups/.
- The 101 guide: docs/guide.html (publish with /publish-guide)
- Decisions log: docs/decisions.md. Read it before any design choice, and follow it when it answers your question. Its "Rules in force" list is what applies; open docs/decisions-archive/ only for an old decision's reasoning.
- How the workflow runs: workflow/README.md

## Stack

TODO: fill in during the first design session.

## Commands

TODO: fill in once the stack is chosen.

- Install: `TODO`
- Run locally: `TODO`
- Test: `TODO`
- Type check (if the language has one): `TODO`
- Lint: `TODO`

## Conventions

TODO: folder structure, naming, libraries to use or avoid.

- Never put secrets (keys, tokens, passwords) in the repo, a pull request or a chat. Keep them in environment variables or a git-ignored file. Never ask Mohannad to print one where Claude can read it.
- Every change ships with tests for its acceptance criteria.
- If a command in this file can't run in your environment (for example the database tests need Docker), say so in the pull request. Never skip it silently.
- One ticket per pull request.

## Branches

- `main` is Mohannad's. Never push to it, merge into it or open a pull request into it.
- Gate 2: Codex must review the final code before Mohannad opens or merges the pull request into main. Only he can skip it.
- Each milestone has a branch `milestone/<slug>`. Thread branches come off it, and pull requests target it.
- Never force push or rewrite history on a shared branch.
- Never add or remove the `reviewer-approved` or `changes-requested` labels: only the reviewer sets them. Open normal pull requests, never drafts.

## When something is not covered

If the docs and the decisions log don't answer a design choice, do not guess. Stop, describe the question with 2 or 3 options in the pull request or ticket, and add the `needs-decision` label. Mohannad answers, and the design partner records the answer in docs/decisions.md.

## Commits

Write commit messages that say what changed and why. Never add co-author, "Generated with" or session-link lines to commits or pull request descriptions.
