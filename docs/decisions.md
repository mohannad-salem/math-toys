# Decisions log

Every agent reads this before making a design choice. Only the design partner edits this file, and only to record a decision Mohannad made.

It stays short on purpose, because every thread and every review reads it:
- **Rules in force:** one line per decision that still applies, newest first. This is what to follow.
- **Full entries for the current milestone:** the question, options and reasoning for decisions made since the last milestone was merged.

When a milestone is finished, the design partner's "milestone close" session moves its full entries to `docs/decisions-archive/<slug>.md` and keeps their one-line rules here. D-numbers never change. Open an archive file only when you need an old decision's reasoning or the options that were turned down.

## Rules in force

- D-029: In the Fourier toy, `CLEAR_THRESHOLD` stays 0.025 (2.5%): Mohannad confirmed by eye that Star at 4 circles, Heart at 7 and π at 14 look clear. (page-frame-fourier)
- D-028: The first half of the Fourier slider's track covers about 1 to 32 circles and the second half the rest, up to 256; arrow keys move one circle, Home and End go to 1 and 256, screen readers hear the real number of circles, and the label keeps the same width so the slider never moves during a drag. (page-frame-fourier)
- D-027: Moving the Fourier slider shows the whole traced curve for that number of circles at once, changing with the drag, while the circles keep running along it; the 9-second drawing from the start still happens when a shape first loads and when a guess round starts. (page-frame-fourier)
- D-026: When another shape loads in the Fourier toy, the old shape fades out while the new one fades in, over about 250 ms (instant with reduced motion); the stage never moves when a guess starts or ends, because the reply line keeps room for its longest text at every width. (page-frame-fourier)
- D-025: In the Fourier toy, π, Star and Heart each have a guess, with the ranges 1–8, 9–25 and 26–256; the question and the reply name the current shape, and choosing a range keeps that shape; for the visitor's own drawing, drawn or opened from a share link, the predict prompt is hidden but its space is kept. (page-frame-fourier)
- D-024: In the Fourier toy, loading a different shape (picking another shape's chip, finishing a drawing that is accepted, or opening a share link) ends the guess round, revealed or not: no range chip is pressed and the reply line is empty; pressing the current shape's own chip keeps the round (widened from the π chip by D-025). (page-frame-fourier)
- D-023: The closing line of the Fourier "CS under the hood" section says the plain DFT runs once "in a few milliseconds", never "in under a millisecond". (page-frame-fourier)
- D-022: While the Fourier toy plays, the finished traced curve stays on screen after the first loop and the circles keep running along it; the trace starts over when a shape or a drawing loads, or when a guess round starts, but no longer when the slider moves (that part is replaced by D-027). (page-frame-fourier)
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

## D-029: The "clear" line stays at 2.5% (2026-12-29)
Question: do the shapes look clear to the eye at the moment the math calls them clear? (page-frame-fourier milestone, Mohannad's hand test)
Options considered: A. keep the line at 2.5%; B. make it stricter; C. make it looser.
Decision: A. Mohannad looked at pictures of Star at 4 circles, Heart at 7 and π at 14 and confirmed they look clear. `CLEAR_THRESHOLD` stays 0.025.
Why: his eye agrees with the math.
Applies to: `CLEAR_THRESHOLD` in the Fourier toy's `math.ts` (page-frame-fourier, criteria 16 and 17).

## D-028: The slider gives small numbers more room (2026-12-29)
Question: how does the Fourier slider spread 1 to 256 circles along its track? (page-frame-fourier milestone, Mohannad's hand test)
Options considered: A. more room for small numbers; B. a wider, evenly spaced slider on its own row; C. keep the scale as built.
Decision: A. The first half of the track covers about 1 to 32 circles and the second half the rest, up to 256. Arrow keys still move one circle at a time, Home and End go to 1 and 256, and screen readers hear the real number of circles. The label keeps the same width whatever the number, so the slider never moves while it is dragged.
Why: one pixel jumped 1 to 3 circles, and the numbers that matter (4, 7 and 14) sat in the first few pixels.
Applies to: the Fourier toy's slider and its label (page-frame-fourier, criterion 11).

## D-027: Moving the slider shows the whole curve (2026-12-29)
Question: what happens to the traced curve when the visitor moves the slider? (page-frame-fourier milestone, Mohannad's hand test)
Options considered: A. show the whole curve; B. show it while dragging and draw it again after letting go; C. clear it at every move, as built.
Decision: A. When the slider moves, the whole traced curve for that number of circles appears at once and changes with the drag. The circles keep running along it, as after a finished loop. The 9-second drawing from the start still happens when a shape first loads and when a guess round starts. This replaces the part of D-022 that cleared the trace on a slider move; the rest of D-022 stays.
Why: the page asks people to watch for the moment the shape appears, and with C they could not see it.
Applies to: the Fourier engine and its stage (page-frame-fourier, criteria 11 and 12).

## D-026: Quick fade between shapes (2026-12-29)
Question: how does the stage change from one shape to another, and why does it jump when a guess ends? (page-frame-fourier milestone, Mohannad's hand test)
Options considered: A. a quick fade; B. morph the outline and the circles, about half a second; C. keep the instant switch.
Decision: A. When another shape loads (a chip, an accepted drawing, or a share link opened on the page), the old shape fades out while the new one fades in, over about 250 ms. With reduced motion the switch is instant. The stage never moves when a guess starts or ends: the reply line keeps room for its longest text at every width.
Why: the hard cut looked glitchy, and on a phone the stage jumped 24 px when a guess ended. The fade is a small change with little risk.
Applies to: the Fourier engine, its stage and the predict prompt's reply line (page-frame-fourier, criteria 13, 15, 19 and 25; docs/design.md, Motion).

## D-025: The guess follows the shape (2026-12-29)
Question: which shapes have a guess? As built, the prompt asks only about π. (page-frame-fourier milestone, Mohannad's hand test)
Options considered: A. π, Star and Heart; B. every shape; C. only π, as built.
Decision: A. Each of the three has a guess, with the same three ranges (1–8, 9–25, 26–256).
- The question reads "How many circles does it take to draw a clear π?", "… a clear star?" or "… a clear heart?". The reply lines name the shape the same way: "the π", "the star", "the heart".
- The math checks each one: Star is clear at 4 circles, Heart at 7 and π at 14.
- Choosing a range keeps the current shape, sets the slider to 1 circle and starts playing.
- Loading a different shape still ends the round (D-024), and the question changes to the new shape. Pressing the current shape's own chip keeps the round. This widens D-024, which named only the π chip.
- For the visitor's own drawing, drawn or opened from a share link, the predict prompt is hidden. Its space is kept, so the stage doesn't move.
Why: the guess on π alone felt limited in the hand test. Own drawings are left out because their answer was nearly always 1–8, too easy to be a real guess.
Applies to: the Fourier toy's predict prompt, shape chips, drawing mode and share links (page-frame-fourier, criteria 13 and 15 to 19, 25).
