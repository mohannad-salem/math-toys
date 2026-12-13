# Data model

The most important thing to get right early; changes here ripple everywhere. Any change to this file is a design decision and goes through Mohannad.

Math Toys has no server, no database and no accounts (brief, "Out of scope"). The only data that leaves the page is the **share link**: a toy's state packed into the page address, after the `#` (D-003, D-014).

## Entities

| Entity | Key fields | Notes |
| --- | --- | --- |
| Share link | toy name, format version, the toy's state | Lives after the `#`, so it never reaches the server. Format: `#<toy>=v<N>.<state>`. |
| Fourier state | the drawn points | The Fourier feature doc sets how many points, how they are packed, and the size limits. |
| Mandelbrot state | `x`, `y`, `zoom`, `iterations`, `palette` | `x`, `y` and `zoom` are written with 17 significant digits (full double precision), so a deep-zoom link opens exactly the same spot. The Mandelbrot feature doc sets the limits, and may add fields (for example the Julia point) before the toy first ships. |

Only Fourier and Mandelbrot have share links in version one (D-003).

## Rules for share links

- Every link carries a format version (`v1`, `v2` and so on). After a toy has shipped, any change to its format needs a new version number, and the code must still read every older version.
- Reading and writing links are pure functions in each toy's `math.ts`. They take and return plain strings and values, and never touch `window` or `location`. The page code reads `location.hash` and passes the string in.
- A link that is broken, tampered with, from an unknown version, or larger than the toy's limits opens the toy's default view. It never throws to the page, crashes or freezes (D-003).
- Unit tests cover each toy's reader and writer: writing then reading gives back the same state (for Mandelbrot, bit for bit), plus broken, tampered and oversized links.

## Relationships

- One share link holds the state of one toy. Opening it scrolls to that toy and loads that state. The other toys open in their default views.

## Who can see or change what

- There is one kind of visitor, and everything on the page is public.
- A share link holds only what the visitor drew or zoomed to. It holds nothing personal.
- The theme choice (light or dark), when the visitor uses the switch, is saved in the browser's `localStorage` under the key `math-toys-theme`, with the value `light` or `dark`. Without a saved choice, the page follows the device (D-018). It is not personal data and needs no consent.
- Nothing else is stored.
