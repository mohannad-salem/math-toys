# Decisions log

Every agent reads this before making a design choice. Only the design partner edits this file, and only to record a decision Mohannad made.

It stays short on purpose, because every thread and every review reads it:
- **Rules in force:** one line per decision that still applies, newest first. This is what to follow.
- **Full entries for the current milestone:** the question, options and reasoning for decisions made since the last milestone was merged.

When a milestone is finished, the design partner's "milestone close" session moves its full entries to `docs/decisions-archive/<slug>.md` and keeps their one-line rules here. D-numbers never change. Open an archive file only when you need an old decision's reasoning or the options that were turned down.

## Rules in force

- D-024: In the Fourier toy, loading another shape (picking Star or Heart, finishing a drawing that is accepted, or opening a share link) ends the guess round, revealed or not: no range chip is pressed and the reply line is empty; pressing the π chip keeps the round. (page-frame-fourier)
- D-023: The closing line of the Fourier "CS under the hood" section says the plain DFT runs once "in a few milliseconds", never "in under a millisecond". (page-frame-fourier)
- D-022: While the Fourier toy plays, the finished traced curve stays on screen after the first loop and the circles keep running along it; the trace is still cleared when the visitor moves the slider, loads a shape or a drawing, or starts a guess round. (page-frame-fourier)
- D-021: Fonts are stored in the project and never loaded from Google Fonts or any other site: Fontsource npm packages as development dependencies (Archivo variable with width and weight axes, Public Sans 400 and 600, IBM Plex Mono 400 and 500), bundled by Vite into the built site. (page-frame-fourier)
- D-020: No haptics (vibration) anywhere in the app. (project-design)
- D-019: Every toy shows "Loading the exhibit…" on its stage while its code loads, and on failure (offline included) "This exhibit didn't load. Check your connection, then try again." with a main-style Try again button that retries. (project-design)
- D-018: The page follows the device's theme until the visitor uses the switch; their choice is saved in `localStorage` (`math-toys-theme`) and applied before the page first draws. (project-design)
- D-017: Every toy's prediction has exactly one right answer that the math checks; when the answer is a number, the choices are ranges. (project-design)
- D-016: The page and its navigation show only toys that are built; no "coming soon" sections or teasers for later toys. (project-design)
- D-015: npm on Node 26 (the current LTS), pinned in `.nvmrc` and `package.json` `engines`; `package-lock.json` is committed, and CI installs with `npm ci`; lint uses ESLint with typescript-eslint. (project-design)
- D-014: Share links put the state after the `#` as `#<toy>=v<N>.<state>`, always with a format version; Mandelbrot `x`, `y` and `zoom` use 17 significant digits; reading and writing links are pure, unit-tested functions in each toy's `math.ts`, tested with broken, tampered and oversized links. (project-design)
- D-013: Drawing uses Canvas 2D, plus one raw WebGL 2 shader for the Mandelbrot, with no drawing libraries; equations use KaTeX with MathML output; tests use Vitest for math and Playwright with axe in CI. (project-design)
- D-012: The site is hosted on Cloudflare Workers with static assets and deployed from our own CI with a Cloudflare API token limited to this site, stored as a GitHub secret; never the Cloudflare GitHub app; the consultant session sets up the deploy job at the first deploy, never a thread. (project-design)
- D-011: Each toy has three layers: pure math functions, a plain TypeScript engine that owns the canvas and loop, and a React UI that never redraws per frame; engines report stats to React at most 4 times a second and share one lifecycle (start, pause off screen or hidden, respect reduced motion, clean up fully on unmount). (project-design)
- D-010: The site is built with Vite, React and TypeScript in strict mode. (project-design)
- D-009: The site is called "Math Toys", and all text spells it "math" (Canadian and US), never "maths"; the domain is chosen later. (project-design)
- D-008: Galton board: balls in `ink`, pins in `muted`, on `surface`; the pile's bars in Galton pink and the bell curve as an `ink` line. (project-design)
- D-007: Mandelbrot and Julia fill their stage edge to edge; the default palette runs from Mandelbrot teal through `ink` to `bg`, and a "Full colour" chip switches to a classic many-colour palette. (project-design)
- D-006: The look is direction 3, "science museum exhibit" (`docs/mockups/direction-3-museum-exhibit.html`): white walls, big Archivo type, numbered exhibits, one colour per toy; every screen follows docs/design.md. (project-design)
- D-005: Each deploy must pass: first download under 150 KB, 60 fps in Chrome's phone emulation with 4x CPU slowdown for Fourier and Galton and while dragging in Matrix and Taylor, Mandelbrot stays responsive and sharpens in steps, Lighthouse 95+ on all four scores with ads off, zero axe errors, CI green; Cloudflare Web Analytics counts visits. (project-design)
- D-004: One fixed-size ad slot, away from the toys, switched on after launch on Mohannad's own domain; its script loads after the page is ready, and a cookie consent banner and a privacy page ship with it. (project-design)
- D-003: Only the Fourier drawing and the Mandelbrot zoom can be shared by link; a broken, tampered or oversized link opens the toy's default view, within set limits on size, zoom and iterations, and never crashes or freezes the page. (project-design)
- D-002: Version one has five toys, built in four milestones, each deployed: page frame + Fourier; matrix + Taylor; Mandelbrot + Julia; Galton board. (project-design)
- D-001: Every toy shows four layers in this order: the playable toy with a one-line prediction prompt, a short plain explanation, a folded "Go deeper" section, and a folded "CS under the hood" section. (project-design)
- D-000: Agents build in threads that open pull requests into milestone branches; only Mohannad merges into main. See workflow/README.md. (setup)

## Full entries for the current milestone

Format for each entry, newest first:

```
## D-001: Short title (YYYY-MM-DD)
Question: what was asked, and where it came from (issue or PR number)
Options considered: A, B, C
Decision: what Mohannad chose
Why: his reason, in a sentence or two
Applies to: which parts of the app this rule covers
```
