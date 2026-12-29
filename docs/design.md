# Design: how the app looks and feels

Owner: Mohannad. Decided in the first design session, before any screen is built; every screen follows it.

The reference is `docs/mockups/direction-3-museum-exhibit.html` (D-006). When this file and the mockup disagree, this file wins. The other files in `docs/mockups/` are rejected ideas: never copy from them.

## Direction

A modern science museum, or a Swiss poster. White walls, big bold type, strong black rules, and a grid. Each toy is a numbered exhibit ("01 Fourier") with its own bright colour and a short wall label. The page feels calm and printed. The colour and the movement come from the toys.

## Colours

Page tokens. Text colours meet 4.5:1 contrast on `bg` and `surface` in both themes.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `bg` | `#fafaf6` | `#111112` | page background |
| `surface` | `#efeee7` | `#1d1d1f` | toy stage, drawer, ad box |
| `ink` | `#111111` | `#f3f2ee` | text, main buttons, rules |
| `muted` | `#55554f` | `#acaba4` | secondary text, labels |
| `line` | `#111111` | `#f3f2ee` | thick rules (2 to 3 px) |
| `soft-line` | `#d6d5cc` | `#34342f` | thin dividers, ghost buttons |
| `success` | `#1f7a3a` | `#6fd08c` | |
| `warning` | `#8a5a00` | `#ffc533` | |
| `error` | `#b5301a` | `#ff8d75` | |

Toy colours. Each toy owns one. Use the colour for strokes, traces, bars, the big exhibit number and nav squares. Use the text colour for any text in that colour. Pressed chips use the pressed fill with the pressed text.

| Toy | Colour light / dark | Text colour light / dark | Pressed fill / text (light) | Pressed fill / text (dark) |
| --- | --- | --- | --- | --- |
| 01 Fourier | `#e4442a` / `#ff6a4d` | `#b5301a` / `#ff8d75` | `#e4442a` / `#111111` | `#ff6a4d` / `#111111` |
| 02 Matrix | `#2b50d8` / `#7590ff` | `#2b50d8` / `#7590ff` | `#2b50d8` / `#ffffff` | `#7590ff` / `#111111` |
| 03 Taylor | `#e0a100` / `#ffc533` | `#8a6200` / `#ffc533` | `#e0a100` / `#111111` | `#ffc533` / `#111111` |
| 04 Mandelbrot | `#00897b` / `#2fc4b2` | `#00756a` / `#2fc4b2` | `#00756a` / `#ffffff` | `#2fc4b2` / `#111111` |
| 05 Galton | `#e2557b` / `#ff7fa0` | `#b83358` / `#ff7fa0` | `#e2557b` / `#111111` | `#ff7fa0` / `#111111` |

Canvas colours for the line-drawn toys (Fourier, Matrix, Taylor), on `surface`:

| Part | Light | Dark |
| --- | --- | --- |
| Target or ghost shape (dashed 2 / 6) | `rgba(17,17,17,.22)` | `rgba(243,242,238,.22)` |
| Helper lines (circles, grid) | `rgba(17,17,17,.28)` | `rgba(243,242,238,.28)` |
| Arms, arrows | `ink` | `ink` |
| The main trace or curve | the toy's colour, 3.2 px | the toy's colour, 3.2 px |
| Axes | `rgba(17,17,17,.10)` | `rgba(243,242,238,.10)` |

### Toys that bring their own colour

- **Mandelbrot and Julia (D-007):** the fractal fills its stage edge to edge, with no `surface` showing. The default palette runs from Mandelbrot teal (`#00897b` light, `#2fc4b2` dark) through `ink` to `bg`, so it reads as one exhibit among five. One chip, "Full colour", switches to a classic many-colour palette, and pressing it again switches back. The rest of the section (number, label, controls, rules) stays in the museum style in both palettes.
- **Galton board (D-008):** balls in `ink` (`#111111` light, `#f3f2ee` dark), pins in `muted`, on `surface`. The bars of the pile are Galton pink (`#e2557b` light, `#ff7fa0` dark), and the bell curve on top is a 2 px `ink` line.

## Type

- **Headings and labels:** Archivo, a variable font with a width axis.
  - Brand: weight 900, width 125%, uppercase.
  - Page title: weight 850, width 112%, 46 to 112 px (scales with the page width).
  - Exhibit number: weight 900, width 62%, 84 to 168 px, in the toy's colour.
  - Toy title: weight 800, 28 to 44 px.
  - Section headings and drawer titles: weight 800, 20 to 22 px.
  - Buttons, tags and small labels: weight 700, 11 to 14 px, uppercase, letter spacing 0.06 to 0.2em.
- **Body:** Public Sans, 17 px, line height 1.55. Lead text 19 px. Small text 14 to 15 px.
- **Numbers and code:** IBM Plex Mono, 12.5 to 16 px; live readouts 24 px.
- **Equations:** KaTeX output.

Scale: 12 / 14 / 15 / 17 / 19 / 22 / 24 / 44, plus the display sizes above.

## Spacing and shape

- Spacing scale: 4 / 8 / 12 / 16 / 24 / 40 / 48.
- Page side padding: 18 px on phones, 44 px on wide screens.
- Layout switch at 760 px wide. Below it, everything stacks in one column. Above it, the toy uses two columns: the stage at 1.5 parts, the notes at 1 part with at least 290 px.
- Corners: square everywhere (radius 0).
- No shadows. Structure comes from rules: 3 px `line` above each toy section and the footer, 2 px on controls and folded sections, 1 px `soft-line` for thin dividers.

## Components

- **Toy section:** a 3 px rule on top. Then the exhibit number and title, with a wall label beside them: a 3 px left border in the toy's colour, a bold name and year, then one line. Then the stage on the left and the notes on the right (D-001 order).
- **Predict prompt:** the tag "Predict" in the toy's text colour, the question in Archivo 24 px, then answer chips. The reply line under them is a live region for screen readers. Every prediction has exactly one right answer, which the math checks. When the answer is a number, the choices are ranges (D-017). In Fourier, the question and the reply name the current shape (π, star or heart); for the visitor's own drawing the prompt is hidden and its space is kept (D-025). Fourier's reply line keeps room for its longest text at every width, so the stage never moves when a guess starts or ends (D-026).
- **Theme switch:** a ghost button in the header that names the other theme ("Dark" or "Light"). The page follows the device until the visitor uses it; after that, their choice is remembered (D-018). The theme is applied before the page first draws, so it never flashes the wrong theme.
- **Stage (canvas):** `surface` background, no border, 4:3 on wide screens and 1:1 on phones. A small mono label in the top left ("EXHIBIT 01 · LIVE") with a square in the toy's colour.
- **Buttons:** at least 44 × 44 px, Archivo 700 14 px uppercase, square corners.
  - Main: `ink` fill, `bg` text (Play / Pause).
  - Secondary: 2 px `ink` outline, transparent.
  - Ghost: 2 px `soft-line` outline (Copy link, theme switch).
  - Chips: like secondary; when pressed (`aria-pressed="true"`), they use the toy's pressed fill and text.
  - No destructive buttons in version one.
- **Slider:** the browser's own range input, at least 44 px tall, coloured with the toy's colour. The label sits beside it with the value in mono ("Circles 12 / 256"). In Fourier, the first half of the track covers about 1 to 32 circles and the second half the rest, up to 256, and the label keeps the same width whatever the number, so the slider never moves while it is dragged (D-028).
- **Folded sections ("Go deeper", "CS under the hood"):** native `details`. A 2 px `ink` rule on top, Archivo 800 20 px title, "+" closed and "–" open, at least 48 px tall.
- **"CS under the hood" drawer:** `surface` background with a 3 px `ink` rule on top. A live frame-time readout in 24 px mono, with a bar in the toy's colour against a 16.7 ms budget. Then label and value rows split by 1 px `soft-line` dividers. It ends with one short "why" line.
- **Hint over the stage** (for example while drawing): `bg` box, 2 px `ink` border, along the bottom of the stage.
- **Navigation:** one link per toy, with a 12 px square in the toy's colour and "01 Fourier". The current toy gets a 4 px bottom border in its colour. On phones the links sit on their own row and scroll sideways.
- **Feedback after an action:** the button's own label changes for about 2 seconds ("Copy link" becomes "Link copied"). No toasts.
- **Ad slot (D-004):** a band with 1 px `soft-line` rules above and below and the label "Advertisement" (11 px, uppercase, tracked). A fixed box: 728 × 90 on wide screens, 320 × 100 below 760 px. Placement as in the mockup: between two toy sections, never beside a stage.
- **Loading a toy (D-019):** every toy uses the same two states, set in the page frame feature doc (criterion 7).
  - While its code loads, the stage shows `surface` with "Loading the exhibit…". The toy's controls stay hidden until it loads.
  - If the load fails (offline included), the stage shows "This exhibit didn't load. Check your connection, then try again." with a **Try again** button that retries the load. **Try again** is a main button (`ink` fill, `bg` text).
- **Icons:** none in version one; text labels only.
- **Haptics (D-020):** none. It's a web page, and iPhone browsers don't support web vibration.

## Motion

- The toys are the motion. Page parts barely move: the frame-time bar eases its width over 300 ms, and nothing else animates.
- When another shape loads in Fourier, the old shape fades out while the new one fades in on the stage, over about 250 ms. With reduced motion the switch is instant (D-026).
- No animation on navigation, folding or switching themes.
- Every toy that moves on its own has a Pause button.
- When the device asks for reduced motion, toys start paused and show the finished result (for Fourier, the whole traced shape). Visitors can still press Play.

## Voice

The page talks like a friendly museum guide: plain, short and a little playful, never cute. It explains with everyday words first and names the math term after. Spelling is Canadian and US "math", never "maths" (D-009).

- Words to use: guess, play, watch, draw, try.
- Words to avoid: unlock, seamless, elevate, journey, "mind-blowing", needless exclamation marks.
- Example lines:
  - "Math you can poke."
  - "Five exhibits you're allowed to touch. Each one asks you to guess first, then lets you play and see why."
  - "How many circles does it take to draw a clear π?"
  - "Too short to trace. Draw a bigger loop."
  - "Your guess: 20. The slider is back at 1 circle. Drag it up and watch for the moment the π appears."
- Button labels say what happens: "Play", "Pause", "Draw your own", "Cancel drawing", "Copy link".

## Accessibility

- Touch targets at least 44 × 44 px.
- Every control is a real HTML control outside the canvas, with a visible label.
- Pressed state uses `aria-pressed` and a fill change, never colour alone.
- Every drag has a tap alternative (for drawing: the preset shape chips).
- Focus ring: 3 px in Matrix blue (`#2b50d8` light, `#7590ff` dark), offset 3 px.
- Text scales with the browser's font size.
- The canvas has `role="img"` and a label saying what it shows.

## Mockups

- Main screen: `docs/mockups/direction-3-museum-exhibit.html` (desktop and phone, both themes).
- Rejected ideas, kept for the record only: `direction-1-lab-notebook.html`, `direction-2-oscilloscope.html`, `direction-2a-bench-instrument.html`, `direction-2b-night-observatory.html`, `direction-3a-dark-vitrine.html`, `direction-3b-screen-print.html`.
