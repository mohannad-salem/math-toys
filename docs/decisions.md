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

## D-024: Loading another shape ends the guess round (2026-12-25)
Question: what happens to a guess round when the visitor loads another shape? (page-frame-fourier milestone; found by the Codex review and reproduced by the consultant)
Options considered: A. end the round when another shape loads; B. keep the round open, as the code does now.
Decision: A. When the visitor picks Star or Heart, finishes a drawing that is accepted, or opens a share link, the round ends: no range chip is pressed and the reply line is empty, whether or not the answer had been revealed. Pressing the π chip during a round keeps the round. Choosing a range again starts a new round, as before.
Why: with B, moving the slider on a Star said "The π became clear at 14 circles", which is wrong for the shape on screen.
Applies to: the Fourier toy's predict prompt, shape chips, drawing mode and share links (page-frame-fourier, criterion 19).

## D-023: The DFT runs "in a few milliseconds" (2026-12-25)
Question: the closing line of "CS under the hood" said the DFT runs "in under a millisecond", but the live readout just above it measured about 2 ms on Mohannad's PC. Does the line change? (page-frame-fourier milestone)
Options considered: A. correct the words; B. leave them.
Decision: A. The full line is now: "Why not the faster FFT? At 256 points the plain DFT runs once in a few milliseconds, and the code stays short enough to read in one go."
Why: the old line contradicted the number shown on the same page.
Applies to: the Fourier toy's "CS under the hood" section (page-frame-fourier, criterion 22).

## D-022: The finished Fourier curve stays while playing (2026-12-25)
Question: what happens to the traced curve when a 9-second loop ends and the next one starts? (page-frame-fourier milestone; the engine built in #18 wipes it)
Options considered: A. keep the finished curve; B. wipe it at each new loop, as the engine in #18 does.
Decision: A. After the first loop the whole curve stays visible, and the circles keep running along it. The trace is still cleared when the visitor moves the slider, loads a shape or a drawing, or starts a guess round.
Why: the approved mockup keeps the shape visible. The predict prompt also asks people to watch for the moment the π appears, which fails if the finished shape vanishes at once.
Applies to: the Fourier engine and its stage (page-frame-fourier, criterion 12).

## D-021: Fonts are stored in the project (2026-12-13)
Question: where do the page's fonts come from? (raised by Mohannad, page-frame-fourier milestone)
Options considered: A. store the font files in the project with Fontsource npm packages; B. load them from Google Fonts or another font site.
Decision: A. The Fontsource packages are development dependencies, and Vite bundles the font files into the built site: Archivo variable (`@fontsource-variable/archivo`, with the width and weight axes), Public Sans 400 and 600 (`@fontsource/public-sans`), and IBM Plex Mono 400 and 500 (`@fontsource/ibm-plex-mono`). Nothing is loaded from Google Fonts or any other site.
Why: the page never contacts another site, so there are no privacy questions, and it loads faster, which helps the Lighthouse score (D-005).
Applies to: the page's fonts and styles, `package.json`, and the architecture stack table.

## D-020: No haptics (2026-12-12)
Question: does the app use haptics (vibration on touch)? (open line in docs/design.md, before the first milestone)
Options considered: A. none; B. vibrate where the browser supports it.
Decision: A, none.
Why: it's a web page, and iPhone browsers don't support web vibration, so it would only work for some visitors.
Applies to: every screen and toy.

## D-019: One loading and failed state for every toy (2026-12-12)
Question: what does a toy's stage show while its code loads, and if the load fails? (open line in docs/design.md, before the first milestone)
Options considered: A. use the Fourier states (page-frame-fourier, criterion 7) as the rule for every toy; B. decide per toy in each feature doc.
Decision: A. While loading, the stage shows "Loading the exhibit…" and the controls stay hidden. On failure, offline included, it shows "This exhibit didn't load. Check your connection, then try again." with a **Try again** button that retries the load.
Change (same session): **Try again** uses the main button style (`ink` fill, `bg` text), not secondary, because it's the only action in that state.
Why: every exhibit loads the same way, so one set of words and one behaviour keeps the page consistent and the later feature docs shorter.
Applies to: every toy's loading, through docs/design.md (Components, "Loading a toy").

## D-018: Theme switch is remembered (2026-12-12)
Question: how do light and dark themes work? (project design session, first feature doc)
Options considered: A. follow the device, with a switch that is remembered; B. follow the device, with a switch for this visit only; C. follow the device, no switch.
Decision: A. The choice is saved in `localStorage` under `math-toys-theme`.
Why: what visitors expect, and a theme choice isn't personal data, so no consent is needed.
Applies to: the page frame, and the data model's list of stored data.

## D-017: Predictions have one checked answer (2026-12-12)
Question: after a visitor guesses, how is the guess checked, and does that apply to every toy? (project design session, first feature doc)
Options considered: for Fourier: A. the visitor judges; B. the math judges; C. no follow-up. Then: B as a rule for all toys, or Fourier only.
Decision: B, as a rule for all toys, in Mohannad's words: every toy's prediction has exactly one right answer that the math checks; when the answer is a number, the choices are ranges.
Why: "predict first" only means something if the guess gets checked. The wording also covers predictions that aren't numbers, such as the shape of the Galton pile.
Applies to: every toy's predict prompt and its `math.ts`.

## D-016: Only built toys appear on the page (2026-12-12)
Question: what does the live page show for toys that aren't built yet? (project design session, first feature doc)
Options considered: A. only built toys; B. "coming soon" teasers for later toys; C. one line listing the next exhibits.
Decision: A.
Why: a portfolio page must look finished whenever someone opens it. Each milestone adds its toy as a complete exhibit.
Applies to: the page frame and navigation, in every milestone.

## D-015: Package manager and Node version (2026-12-12)
Question: which package manager, and which Node version? (project design session)
Options considered: A. npm; B. pnpm; C. Bun.
Decision: A, npm, on the current Node LTS (Node 26). Rules from Mohannad: commit `package-lock.json`, use `npm ci` in CI, and pin the Node version in the repo (`.nvmrc` and the `engines` field).
Why: npm needs no setup in any environment, including cloud threads; pinning keeps every machine on the same versions.
Lint: ESLint with typescript-eslint, suggested by the design partner and confirmed by Mohannad.
Applies to: the repo setup and CI.

## D-014: Share link format (2026-12-12)
Question: where does a toy's state go in a share link? (project design session)
Options considered: A. after the `#`, with a version number; B. in the query string; C. short codes stored on a server.
Decision: A. Rules from Mohannad: Mandelbrot links store `x`, `y` and `zoom` at full double precision (17 significant digits), so a deep-zoom link opens exactly the same spot; reading and writing links are pure functions in each toy's `math.ts`, unit-tested with broken, tampered and oversized links.
Why: the part after `#` never reaches the server and works on a static host; the version keeps old links working after a format change.
Applies to: the Fourier and Mandelbrot toys, and the page code that reads the address.

## D-013: Drawing, equations and tests (2026-12-12)
Question: which tools for drawing, equations and tests? (project design session, from the research summary)
Options considered: drawing: Canvas 2D with one WebGL 2 shader, or plot libraries such as Mafs (dropped: it draws through React, which breaks D-011); equations: KaTeX with MathML output; tests: Vitest, plus Playwright with axe.
Decision: accept the research picks: Canvas 2D for four toys and one raw WebGL 2 shader for the Mandelbrot (with a float32 / emulated float64 switch); KaTeX with MathML output; Vitest for unit tests; Playwright and axe in CI.
Why: no drawing libraries keeps the first download small and the engines consistent. MathML makes equations readable to screen readers.
Applies to: every toy, CI.

## D-012: Hosting and deploys (2026-12-12)
Question: where is the site hosted, and how does it get deployed? (project design session)
Options considered: A. Cloudflare Workers with static assets; B. Cloudflare Pages; C. GitHub Pages.
Decision: A. Rule from Mohannad: no Cloudflare GitHub app. Deploys run from our own CI with a Cloudflare API token limited to this site, stored as a GitHub secret. The consultant session sets up the deploy job at the first deploy, not a thread.
Why: Cloudflare now recommends Workers for new static sites, and Pages gets no new features. No outside app gets write access to the repo, and the token can only touch this one site.
Applies to: hosting, CI, secrets.

## D-011: How a toy is split up in the code (2026-12-12)
Question: how is each toy structured inside the code? (project design session)
Options considered: A. three layers: math, engine, React UI; B. React state drives everything and the canvas redraws on each change; C. a library per toy, such as Mafs.
Decision: A, plus two rules from Mohannad: the engine reports stats to React (for the CS drawer) only a few times a second, never every frame; and every engine follows one shared lifecycle: start, pause when off screen or hidden, respect reduced motion, and fully clean up when its component unmounts.
Why: React stays out of the 60 fps loop, the math is easy to test, and every toy has the same shape, which makes a clear story for interviews.
Applies to: every toy, and the shared engine code.

## D-010: Framework (2026-12-12)
Question: what is the page built with? (project design session)
Options considered: A. Vite + React + strict TypeScript; B. Vite + plain TypeScript, no framework; C. Vite + Preact + strict TypeScript.
Decision: A.
Why: React matches what employers ask for, and the 150 KB first-load budget still has room after React's roughly 45 KB.
Applies to: the whole codebase.

## D-009: Name and spelling (2026-12-12)
Question: what is the site called, and is it "math" or "maths"? (project design session)
Options considered: name: A. Math Toys; B. a museum name such as "Please Touch"; C. Mohannad's name in front, on a personal domain. Spelling: "math" or "maths".
Decision: "Math Toys", spelled "math" everywhere. The domain is chosen later.
Why: the name says what it is in a resume line and matches the repo; "math" is what Canadian and US readers use.
Applies to: all page text, the page title, the README and the 101 guide.

## D-008: Galton board colours (2026-12-12)
Question: how do the Galton balls stay easy to see in the light museum style? (project design session)
Options considered: A. ink balls on `surface`, pink bars, ink bell curve; B. balls in Galton pink.
Decision: A.
Why: small, fast balls need the strongest contrast; pink on light grey only just passes 3:1.
Applies to: the Galton board toy, both themes.

## D-007: Mandelbrot palette (2026-12-12)
Question: how does a full-colour fractal fit the light museum style? (project design session)
Options considered: A. teal family only; B. full colour only; C. teal family by default, with a switch to full colour.
Decision: C. The fractal fills its stage edge to edge, and a "Full colour" chip switches palettes.
Why: a calm first impression that matches the other exhibits, with the classic look one tap away. Changing the palette in a shader is cheap.
Applies to: the Mandelbrot and Julia toy, both themes.

## D-006: The look: science museum exhibit (2026-12-12)
Question: which visual direction does the site follow? (project design session)
Options considered: 1. lab notebook; 2. oscilloscope; 3. science museum exhibit. Variations tried and turned down: 2a bench instrument, 2b night observatory (from 2); 3a dark vitrine, 3b screen print (from 3). All stay in `docs/mockups/` as rejected ideas.
Decision: direction 3, unchanged, as in `docs/mockups/direction-3-museum-exhibit.html`.
Why: Mohannad liked it most. It looks designed on purpose, and one colour per toy makes five toys on one long page easy to tell apart. The 3a and 3b canvas variations did not win him over.
Applies to: every screen, through docs/design.md.

## D-005: How we'll know it works (2026-12-12)
Question: what are the brief's success measures? (project design session)
Options considered: A. measured quality numbers; B. visitor numbers from a cookie-free counter; C. career results. For Matrix and Taylor: 60 fps while dragging, or no number.
Decision: A as pass or fail, plus B in the background with Cloudflare Web Analytics. The targets: first download under 150 KB; 60 fps for Fourier and Galton, and while dragging in Matrix and Taylor; the Mandelbrot page stays responsive while zooming and sharpens in steps (rough first, then fine) instead of freezing; Lighthouse 95+ on all four scores with ads off; zero axe errors; CI green.
Change (same session): the 60 fps checks run in Chrome's phone emulation with 4x CPU slowdown, not on a mid-range Android phone, because Mohannad doesn't have one.
Why: measured numbers are testable and honest enough to put on a resume. A shader zooming deep can't promise 60 fps, so the Mandelbrot target is about never freezing.
Applies to: every milestone's checks before deploy, and the CI setup.

## D-004: One ad slot, switched on after launch (2026-12-12)
Question: should the site earn a little money? (raised by Mohannad in the project design session)
Options considered: no ads (the original plan: a demo, not for money); one ad slot from an ad network such as Google AdSense.
Decision: leave room for one ad slot, switched on after launch once the site has Mohannad's own domain. The slot has a fixed size and sits away from the toys, so nothing jumps or covers a canvas. The ad script loads only after the page is ready, so the first-load budget holds. A cookie consent banner and a privacy page ship with it.
Why: a small side income is now a goal, but the portfolio comes first, so the ad must never hurt the first impression or the performance numbers.
Applies to: the page layout, the loading order, the first-load budget, the consent banner and the privacy page.

## D-003: Share by link for Fourier and Mandelbrot (2026-12-12)
Question: does the page keep anything a visitor makes? (project design session)
Options considered: A. nothing is kept; B. share by link, with the toy's state in the page address and no server; C. a small gallery with a backend.
Decision: B, for the Fourier drawing and the Mandelbrot zoom only. A broken, tampered or oversized link falls back to the toy's default view. Links have limits on size, zoom and iterations, and never crash or freeze the page.
Why: those are the two things visitors would want to send, and sharing by link needs no server.
Applies to: the Fourier and Mandelbrot toys, and the code that reads and writes the page address. The exact limits go in each toy's feature doc.

## D-002: Version one scope and build order (2026-12-12)
Question: how many toys go in version one, and in what order? (project design session)
Options considered: A. all five; B. three first (Fourier, matrix, Mandelbrot), the other two later; C. one toy per milestone from the start.
Decision: A as the goal, built one milestone at a time and deployed after each: 1. page frame + Fourier; 2. matrix + Taylor; 3. Mandelbrot + Julia; 4. Galton board.
Why: the full five make a strong page, and small deployed steps keep a working live link from the first milestone.
Applies to: the brief's feature list; how the coordinator plans milestones.

## D-001: Audience and the four layers of every toy (2026-12-12)
Question: who is the page mainly for: hiring people, curious learners, or both? (project design session)
Options considered: A. hiring people first, with learning as the content; B. curious learners first, engineering kept in the README; C. both, equally.
Decision: C, layered. Each toy plays first with a one-line "predict what happens" prompt, then a short plain explanation, then two folded sections: "Go deeper" for learners and "CS under the hood" for engineers.
Why: Mohannad wants the page to teach for real and to show engineering skill. Folding the deeper parts keeps the first impression simple for both audiences.
Applies to: every toy's layout and writing; the brief's audience.
