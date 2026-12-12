# Review checklist

The reviewer checks every pull request against this list. Gate 2 and gate 3 are in workflow/README.md (steps 9 and 10) and `/finish-milestone`.

## Every pull request

- [ ] Targets a `milestone/` branch, never main
- [ ] Tests and lint pass
- [ ] Every acceptance criterion in the ticket is met and has a test (none skipped or weakened)
- [ ] Follows docs/architecture.md and docs/data-model.md
- [ ] Respects every rule in docs/decisions.md
- [ ] Stays within the ticket's scope
- [ ] Screens and their words follow docs/design.md and handle every state the feature lists
- [ ] No secrets, keys or passwords in the code
- [ ] No co-author or "Generated with" lines in commits
