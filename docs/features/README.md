# Feature goals

One file per feature, written with the design partner. Template:

```
# Feature: <name>

Goal: what the user can do when this is done, in one or two sentences.

Acceptance criteria:
1. ...
2. ...

Screens (or write "No UI"):
- <screen>: what's on it, and how it looks when empty, loading, failed, offline and done. Follows docs/design.md.
  Mockup (optional): docs/mockups/<file>.html
  After each action: what happened, how to undo it (where it can be), and what's next. No dead ends: every error says what to do.
  Words: the exact button, title, error and empty-state text, following the voice in docs/design.md.
  Motion (if any): one step per line (for example: icon turns, then the bar grows, then the label fades in).
  Check: double taps, raw error text, the keyboard covering inputs, Back losing typed input, dark mode.

Hand test data: what the gate 2 hand test needs to exist (accounts, records, a past date). A thread writes a local seed script for it; write "None" if a fresh install is enough.

Out of scope:
- ...
```

Then run `/new-milestone <slug>` in an ordinary `claude` session and ask the project to plan it (workflow/README.md, steps 2 and 3).
