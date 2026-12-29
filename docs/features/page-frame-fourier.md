# Feature: Page frame + Fourier epicycles

Slug: `page-frame-fourier` (milestone 1 of 4, D-002)

Goal: a visitor opens Math Toys and finds a finished-looking page with one exhibit, Fourier epicycles. They guess how many circles it takes to draw a clear π, star or heart and get a real answer. They can play with the circles, draw their own shape, share it by link, and read how it works, both as math and as code.

Follows: docs/design.md (look), docs/architecture.md (three layers and the engine lifecycle), docs/data-model.md (share links), and the decisions log.

## Acceptance criteria

### Page frame

1. The browser tab title is `Math Toys`. The header shows the brand "MATH TOYS", a nav with one link, "01 Fourier" (with a Fourier-colour square, marked as current), and the theme switch. No other toys appear anywhere on the page (D-016).
2. The intro shows the title "Math you can poke." ("poke." in Fourier colour) and the line "Exhibits you're allowed to touch. Each one asks you to guess first, then lets you play and see why."
3. The footer shows "Built by Mohannad Salem" and a "Source on GitHub" link to `https://github.com/mohannad-salem/math-toys`.
4. Without a saved choice, the theme follows the device. Pressing the switch flips the theme, and its label names the other theme ("Dark" or "Light"). The choice is saved in `localStorage` as `math-toys-theme` (`light` or `dark`). On the next load, a saved choice is applied before the page first draws, with no flash of the other theme (D-018).
5. Below 760 px wide, everything is one column. At 760 px and wider, the Fourier section uses two columns as in docs/design.md. At 320 px wide there is no sideways scrolling.
6. The first download, before any toy code, is under 150 KB compressed. The Fourier code (math, engine, UI, KaTeX) is a separate file loaded after the page frame (D-005, D-011).
7. While the Fourier code loads, the stage shows "Loading the exhibit…". If it fails to load (including offline), the stage shows "This exhibit didn't load. Check your connection, then try again." with a **Try again** button that retries the load.

### Fourier exhibit

8. The section shows the exhibit number "01" in Fourier colour, the title "Fourier epicycles", and the wall label "**Joseph Fourier, 1807.** Circles riding on circles can draw anything, even your doodle."
9. On first load (without a share link), the toy shows the π shape with **4 circles**, playing. With reduced motion, it starts paused and shows the whole traced curve (docs/design.md, Motion).
10. Every shape is centred, scaled and resampled to 256 points along its length. The DFT turns them into 256 circles, sorted biggest first. The engine draws the first k circles, their arms, the dashed target shape and the traced curve, using the canvas colours in docs/design.md.
11. The slider runs from 1 to 256 circles. Its label reads "Circles <k> / 256".
    - Moving it shows the whole traced curve for the new k on the next frame. The curve changes with the drag, and the circles keep running along it (D-027).
    - The first half of the track covers about 1 to 32 circles and the second half the rest, up to 256 (D-028).
    - Arrow keys move one circle at a time. Home goes to 1 and End goes to 256. Screen readers hear the real number of circles, not the position on the track (D-028).
    - The label keeps the same width whatever the number, so the slider never moves while it is dragged (D-028).
12. **Play** / **Pause** toggles the animation. One loop takes 9 seconds. While playing, the curve is drawn from the start when a shape or a drawing first loads and when a guess round starts. After that first loop, the finished curve stays on screen, and the circles keep running along it (D-022). Moving the slider never clears the curve (D-027, criterion 11). While paused, the stage shows the whole traced curve for the current k.
13. The shape chips **π**, **Star** and **Heart** load that shape. The current shape's chip is pressed (`aria-pressed="true"`). After a drawn shape loads, no chip is pressed. When another shape loads (a chip, an accepted drawing, or a share link opened on the page), the old shape fades out while the new one fades in, over about 250 ms. With reduced motion the switch is instant (D-026).
14. **Draw your own** enters drawing mode. The button reads **Cancel drawing**, and the hint "Draw one loop with your finger or mouse. Lift to finish." appears. The stage takes the pointer without scrolling the page. Lifting the pointer finishes the drawing. **Cancel drawing** or Escape leaves drawing mode and keeps the previous shape.
15. A drawing with fewer than 20 sampled points, or smaller than 10% of the stage, is refused. Drawing mode stays on, with the hint "Too short to trace. Draw a bigger loop." A drawing that passes becomes the new shape and starts playing, and the predict prompt is hidden (criterion 18).

### Predict (D-017)

16. `math.ts` has a function that measures the gap between the traced curve for k circles and the target shape: the average distance, as a share of the shape's size. A named constant `CLEAR_THRESHOLD` sets when a shape counts as "clear". Each of π, Star and Heart has its own `clearAt`: the smallest k whose gap is under the threshold for that shape (D-025).
17. `CLEAR_THRESHOLD` is 0.025 (2.5%). Mohannad confirmed it by eye in his hand test (D-029). It makes Star clear at 4 circles, Heart at 7 and π at 14. All three shapes use the same three range choices: 1–8, 9–25 and 26–256 (D-025). Unit tests pin each shape's `clearAt` and check that exactly one range contains it.
18. The prompt asks about the current shape, with the three range chips (D-025). Choosing one presses that chip, keeps the current shape, sets the slider to 1 circle, starts playing and draws the curve from the start (D-027). The reply line is a live region. The exact words for each shape:

    | Shape | Question | Reply after a guess |
    | --- | --- | --- |
    | π | "How many circles does it take to draw a clear π?" | "Your guess: <range>. The slider is back at 1 circle. Drag it up and watch for the moment the π appears." |
    | Star | "How many circles does it take to draw a clear star?" | "Your guess: <range>. The slider is back at 1 circle. Drag it up and watch for the moment the star appears." |
    | Heart | "How many circles does it take to draw a clear heart?" | "Your guess: <range>. The slider is back at 1 circle. Drag it up and watch for the moment the heart appears." |

    For the visitor's own drawing, drawn or opened from a share link, the whole predict prompt is hidden, also from the keyboard and screen readers. Its space is kept, so the stage doesn't move (D-025).
19. After a guess, the first time the slider reaches the current shape's `clearAt` or more, the reply gives the answer. The exact words for each shape (D-025):

    | Shape | Right guess | Wrong guess |
    | --- | --- | --- |
    | π | "The π became clear at 14 circles. You guessed <range>, so you were right." | "The π became clear at 14 circles. You guessed <range>, so not quite this time." |
    | Star | "The star became clear at 4 circles. You guessed <range>, so you were right." | "The star became clear at 4 circles. You guessed <range>, so not quite this time." |
    | Heart | "The heart became clear at 7 circles. You guessed <range>, so you were right." | "The heart became clear at 7 circles. You guessed <range>, so not quite this time." |

    - The number in the reply comes from that shape's `clearAt`.
    - Choosing again starts a new round.
    - Loading a different shape ends the round, whether or not the answer had been revealed: when the visitor picks another shape's chip, finishes a drawing that is accepted, or opens a share link, no range chip is pressed and the reply line is empty (D-024). The question changes to the new shape, or the prompt is hidden for a drawing (D-025).
    - Pressing the current shape's own chip during a round keeps the round (D-025).
    - The stage never moves when a guess starts or ends: the reply line keeps room for its longest text at every width (D-026).

### Explanation and folded sections (D-001)

20. "What's going on" shows the explanation from the mockup: "Every circle spins at a steady speed, and each one rides on the tip of the one before. Big, slow circles sketch the rough shape. Small, fast ones add the sharp corners. With enough circles, the last tip can trace any closed drawing, including yours."
21. "Go deeper" is folded by default. It shows the DFT explanation from the mockup, with the equation rendered by KaTeX with MathML output.
22. "CS under the hood" is folded by default. When open, it shows live: frame time (with a bar against the 16.7 ms budget), frame rate, the gap for the current k (as a percentage), how long the DFT took, "<k> circles: O(k)" per frame, the pixel ratio ("capped at 2"), "64-bit floats", and "paused when off screen". It ends with the line "Why not the faster FFT? At 256 points the plain DFT runs once in a few milliseconds, and the code stays short enough to read in one go." (D-023) The engine updates these values at most 4 times a second (D-011).

### Share link (D-003, D-014)

23. **Copy link** copies the page address, without any query string (the part after a `?`), followed by `#fourier=v1.<state>`. The link holds only the drawing (docs/data-model.md). The state is the current shape as 128 points, each x and y rounded to one of 256 steps (1 byte each), packed as base64url (about 350 characters). The button reads "Link copied" for 2 seconds.
24. If the clipboard is blocked, the button reads "Couldn't copy" for 2 seconds, and the link appears in a selected text field so the visitor can copy it by hand.
25. Opening a page address with a valid `#fourier=v1.` link loads that shape (resampled to 256 points) at 4 circles, playing, and scrolls to the Fourier section. The predict prompt is hidden and its space is kept (D-025). When the link is opened on a page that is already showing the toy, the shapes fade as in criterion 13 (D-026).
26. A link longer than 2,000 characters, a decoded point count outside 16 to 128, invalid base64url, or an unknown version opens the default π view. Nothing is thrown to the page, and nothing freezes.
27. Reading and writing links are pure functions in `math.ts`. Unit tests cover the round trip (write, then read, gives the same rounded points) and each case in criterion 26.

### Engine lifecycle and quality (D-005, D-011)

28. The engine pauses when the canvas is off screen or the tab is hidden, and resumes when it's back. When its component unmounts, no animation frame, listener, observer or timer is left running (tested).
29. Unit tests cover resampling, centring and scaling, the DFT (rebuilding the 256 points from all 256 circles to within 1e-9), the gap function, `clearAt` for π, Star and Heart, and the link reader and writer.
30. axe finds zero errors in both themes. Every control is a real HTML control of at least 44 × 44 px with a label. The canvas has `role="img"` and a label. Every control except freehand drawing works by keyboard (the shape chips are the tap and keyboard alternative).
31. Lighthouse scores 95 or more on all four scores. Mohannad hand-tests 60 fps at 256 circles in Chrome's phone emulation with 4x CPU slowdown before the deploy (D-005).

## Screens

- **The page (one screen):** header, intro, Fourier section, footer. Follows docs/design.md and `docs/mockups/direction-3-museum-exhibit.html`, without the ad band and without the Matrix teaser.
  Mockup: docs/mockups/direction-3-museum-exhibit.html
  - **Loading:** the stage shows `surface` with "Loading the exhibit…"; the controls are hidden until the toy loads.
  - **Failed or offline:** the stage shows "This exhibit didn't load. Check your connection, then try again." and **Try again**.
  - **Playing (default):** π, 4 circles, tracing. **Pause** is the main button.
  - **Paused:** whole curve shown, **Play** is the main button.
  - **Reduced motion:** opens as Paused.
  - **Drawing mode:** hint at the bottom of the stage, **Cancel drawing** pressed, the stage shows the stroke as it's drawn in Fourier colour.
  - **Too short:** drawing mode stays on, and the hint changes to "Too short to trace. Draw a bigger loop."
  - **Moving the slider:** the whole curve for that number of circles, changing with the drag, with the circles running along it.
  - **Switching shapes:** the old shape fades out while the new one fades in, and the question changes to the new shape.
  - **Guessed:** the current shape stays, one range chip pressed, slider at 1, reply line with the guess.
  - **Revealed:** the reply line says where the π, the star or the heart became clear and whether the guess was right.
  - **Own drawing:** no shape chip pressed, the predict prompt hidden and its space kept.
  - **Opened from a link:** the drawn shape, at 4 circles, playing, with the predict prompt hidden as in Own drawing. A bad link looks exactly like the default view.
  - **Copy link:** "Link copied" for 2 seconds; or "Couldn't copy" plus the link in a selected text field.
  - **Dark theme:** every state above, in the dark tokens.
  After each action: a guess can be changed by choosing another range; a drawing can be replaced by a chip or a new drawing; Escape cancels drawing. No dead ends: every failure message says what to do.
  Words: exactly as written in the criteria above.
  Motion: only the toy moves; shapes fade over about 250 ms when they switch (instant with reduced motion, D-026); the frame-time bar eases over 300 ms; nothing else animates.
  Check: the stage staying still when a guess starts, is revealed or ends, on a phone and on a wide screen; the slider staying still while it is dragged from 1 to 256; double-tapping chips and Copy link, pointer leaving the stage mid-drawing (it counts as lifting), the page scrolling while drawing on a phone, dark mode, 320 px width, browser zoom at 200%.

## Out of scope

- The ad slot, the consent banner and the privacy page: no ad code in this milestone (D-004).
- Any other toy, teaser or "coming soon" section (D-016).
- The deploy job, the Cloudflare token and Cloudflare Web Analytics: Mohannad's consultant session sets them up at the first deploy (D-012).
- The domain (D-009).
- Saving drawings anywhere except in the share link (D-003).
