# Milestone 1: Page frame + Fourier epicycles (page-frame-fourier)

Full entries, newest first. The rules that apply are the one-line versions in `docs/decisions.md`. D-001 to D-020 are marked `(project-design)` there: they come from the project design session, before this milestone, and are kept in this file too.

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
