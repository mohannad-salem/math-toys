# Architecture

Keep this to 1 or 2 pages. Test: if two workers read this and built separate features, would their work fit together?

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| Runtime and packages | Node 26 (LTS) with npm | Pinned in `.nvmrc` and the `engines` field; `package-lock.json` is committed and CI installs with `npm ci` (D-015). |
| Build tool | Vite | Fast local server and small production builds, with each toy split into its own file (D-010). |
| Language | TypeScript in strict mode | Catches type mistakes before the code runs (D-010). |
| UI | React | Page, controls and folded sections. It's the most-asked skill in junior web job ads, so reviewers read it easily (D-010). |
| Drawing | Canvas 2D for Fourier, Matrix, Taylor and Galton; one raw WebGL 2 shader for Mandelbrot and Julia, with a float32 / emulated float64 switch | No drawing libraries. Engines draw directly (D-011, D-013). |
| Fonts | Fontsource npm packages, as development dependencies: Archivo variable (width and weight axes), Public Sans 400 and 600, IBM Plex Mono 400 and 500 | Vite bundles the font files into the built site. Never loaded from Google Fonts or any other site, so the page contacts no other site and loads faster (D-021). |
| Equations | KaTeX, with MathML output | Screen readers can read MathML. Loaded with each toy, not in the first download (D-013). |
| Unit tests | Vitest | Tests every function in each toy's `math.ts` (D-013). |
| Browser tests | Playwright, plus axe accessibility checks, in CI | Checks the page in a real browser, and finds accessibility errors (D-005, D-013). |
| Hosting | Cloudflare Workers with static assets | Cloudflare's current home for new static sites. Free, fast worldwide, and a custom domain is easy later (D-012). |
| Visit counting | Cloudflare Web Analytics | No cookies, no consent banner needed (D-005). |

## Main pieces and how they connect

One static web page. The page frame (header, navigation, intro, ad slot, footer) is React. Each toy is loaded as its own file when it is needed, and has three layers (D-011):

```
React UI (buttons, sliders, drawer)
   │  calls engine methods: setCircles(20), play(), pause()
   ▼
Engine (plain TypeScript class: owns the canvas and the animation loop)
   │  calls pure functions
   ▼
Math (pure functions: no DOM, no browser APIs)

Engine ──stats, at most 4 times a second──▶ React UI ("CS under the hood")
```

Suggested folders (the coordinator may refine them in the first milestone):

```
src/
  page/            page frame: header, nav, intro, ad slot, footer
  shared/
    engine/        the shared engine lifecycle (base class or helper)
    ui/            shared React pieces: buttons, chips, slider, folded sections, CS drawer
    styles/        design tokens from docs/design.md
  toys/
    fourier/
      math.ts      pure functions, with math.test.ts beside it
      engine.ts    the canvas engine
      Fourier.tsx  the React UI
```

## Rules every feature must follow

- Keep the three layers apart (D-011):
  - `math.ts` never touches the DOM, the canvas or `window`. Its functions take numbers and return numbers.
  - The engine never imports React.
  - React components never draw on the canvas, and never store per-frame values in state.
- The engine reports stats to React (frame time, frame rate and so on) at most 4 times a second, never every frame (D-011).
- Every engine follows the same lifecycle, from the shared engine code (D-011):
  1. It starts when its component mounts.
  2. It pauses when its canvas is off screen (IntersectionObserver) or the tab is hidden (`visibilitychange`), and resumes when it's back.
  3. When the device asks for reduced motion, it starts paused and shows the finished result (docs/design.md, Motion).
  4. When its component unmounts, it cleans up fully: it cancels the animation frame, removes every listener and observer, and releases any WebGL context.
- Every function in `math.ts` has unit tests.
- Pixel ratio is capped at 2 for every canvas.

## Environments

- **Local:** the Vite dev server, while building. Threads run the tests locally and in CI.
- **Live:** Cloudflare Workers with static assets (D-012). There is no server code: the Worker only serves the built files.
- **How a change goes live:** Mohannad approves each deploy (gate 3), after the milestone is merged into main and passes the checks in the brief (D-005). The deploy runs from our own CI, with a Cloudflare API token limited to this one site, stored as a GitHub secret. Never install Cloudflare's GitHub app (D-012).
- **Who sets up the deploy job:** Mohannad's consultant session, at the first deploy. Threads never add or change the deploy job or its secret (D-012).
