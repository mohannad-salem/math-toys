# House style

How to write instructions that agents follow: CLAUDE.md, the project instructions box, the reviewer prompt, agent files, skills and checklists. The design partner and `/kit-review` read this file. Use the words in workflow/glossary.md.

## Sentences

- Write one action per step or bullet.
- Say who acts: "The reviewer labels it", "Mohannad merges".
- Start steps with the verb: "Run the tests", not "The tests should be run".
- Aim for 20 words or fewer per sentence. Split long sentences; keep the small words (a, the) when you do.
- Cut words that change nothing ("simply", "just", "basically", "please note").

## Rules

- Use fixed words for how strict a rule is: a plain verb, "must" or "Never" for required; "Prefer X over Y" for a default; "Optional:" for a choice. Never use "should": agents read it as optional.
- Write limits as "Never …" or "Do not …", and say what to do instead when there is something: "Never push to main. Open a pull request into the milestone branch."
- Avoid broad advice such as "handle edge cases" or "follow good style". Name the case or the command.
- Put the trigger first, and make it something an agent can see: "If the diff touches `supabase/`, run the database tests." Do not wrap a rule that always applies in an "if".
- Do not nest conditions ("if A, then B, unless C, else D"). Split them into separate rules.
- Add a one-sentence reason only when an edge case or a script depends on it. Leave out history ("after the March incident…").

## Exact strings

- Put commands, paths, labels and names in backticks.
- When a script reads a line (a workflow, a check), copy it word for word in a fenced block and label it: `Exact string (read by .github/workflows/merge-reviewed.yml):`. Never reword it.
- Write placeholders in angle brackets (`<sha>`, `<slug>`) and say what each means.

## Structure

- One `#` title, then `##` sections. Never skip a level.
- Use numbered lists only when order matters. Use bullets otherwise, and tables for lists of terms or choices.
- Give every rule one home. Do not repeat a rule in another file. Point to its home instead, only for files the same agent always reads.

## Adding and removing rules

- Add a rule only after an agent made the same mistake twice, or once when it was costly.
- Prefer a check (CI, the merge workflow, a hook, a ruleset) over a sentence when a script can enforce it.
- Mark a rule that only works around a model's habit: `<!-- patch: <model>, <YYYY-MM-DD> -->`. Remove it when a newer model no longer needs it.

## Design docs

Docs the design partner writes (`docs/`) follow the words in workflow/glossary.md, the exact-strings rules and the feature doc headings. Their sentences may be longer, to explain trade-offs.
