# Design: how the app looks and feels

Owner: Mohannad. Decided in the first design session, before any screen is built; every screen follows it. For an existing app, the design partner drafts it from the app as it is, and Mohannad confirms or changes it.

How it's decided: the design partner offers 2 or 3 visual directions, each with a clickable mockup of the main screen in `docs/mockups/` (plain HTML, opened in a browser). Mohannad picks one, mixes them, or asks for more. Aim for an app that looks designed on purpose: one clear direction that fits the subject, not a default template. Avoid the generic look (purple gradients, everything centred, emoji as icons, the same rounded card everywhere).

## Direction

TODO: the feel in 2 or 3 sentences, and 1 to 3 apps or sites Mohannad likes the look of.

## Colours

TODO: named tokens with light and dark values: background, surface, text, muted text, accent, success, warning, error. Text contrast at least 4.5:1 in both themes.

## Type

TODO: heading face, body face, sizes (a short scale, e.g. 12 / 14 / 16 / 20 / 28), and weights.

## Spacing and shape

TODO: spacing scale (e.g. 4 / 8 / 12 / 16 / 24 / 32), corner radius, shadows or borders, max content width.

## Components

TODO: how each looks and behaves: buttons (main, secondary, destructive), inputs and their error state, cards or list rows, navigation, empty states, loading, errors, confirmations, toasts. Icons: one set, one style and stroke weight; the active tab uses the filled icon, not just a colour. Haptics: which few moments get one (none on every tap), and an off switch.

## Motion

TODO: where animation is used and how long (e.g. 150 to 250 ms). Springs for things people drag, so a grab mid-motion keeps its speed; short fades or eases for the rest. No motion on frequent actions such as switching tabs, and never make people wait for an animation before they can tap. When the device asks for reduced motion, cut movement to fades or nothing.

## Voice

TODO: who the app talks to and its tone, in 2 sentences; words to use and words to avoid (generic AI phrasing such as "unlock", "seamless", "elevate", needless exclamation marks); 3 to 5 example lines. Button labels say what happens ("Save", "Delete account"); errors say what went wrong and what to do next; empty states say what goes here and how to add it; no raw error text.

## Accessibility

TODO: touch targets at least 44 px, text that scales, labels for every control, never colour alone to show state.

## Mockups

TODO: links to `docs/mockups/*.html`, one per main screen, matching the chosen direction.
