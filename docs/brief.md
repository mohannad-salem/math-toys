# Product brief

Owner: Mohannad. Drafted with the design partner; every line here is a decision Mohannad made.

## Who it's for

Two audiences, served equally, in layers so the first impression stays clear:

- **Hiring people:** recruiters and engineers looking at Mohannad's portfolio for internships and new-grad jobs. They often give it a minute or two, then open the repo.
- **Curious learners:** students and anyone who wants to see a math idea move and understand it.

Every toy shows the same four layers, in this order (D-001):

1. The toy itself, playable at once, with a one-line "predict what happens" prompt.
2. A short, plain explanation.
3. "Go deeper", folded: more math, for learners.
4. "CS under the hood", folded: how it's built and how fast it runs, for engineers.

## Goals

1. **Portfolio first:** a live page and a clean repo that help Mohannad get internships and new-grad jobs.
2. **Small side income second:** one ad slot, switched on after launch (D-004). The ad never gets in the way of the toys or the first impression.

## The problem

Most math sites are textbooks, calculators or videos: you read, type or watch. Few let you make your own input and see the idea react at once. Math Toys is one page where you draw, drag and zoom, guess what will happen first, then see why. For hiring people, it's also proof that Mohannad builds like an engineer: tested, accessible and fast, with the numbers to show it.

## Version one features

One web page with five math toys, called **Math Toys** (D-009). The domain is chosen later, by the ads step (D-004) at the latest. Each toy's details live in its own feature doc in `docs/features/`.

1. **Page frame:** the single page that holds the toys, with the four layers from D-001 for each toy.
2. **Fourier epicycles:** spinning circles that trace a shape.
3. **Matrix grid transformations:** a 2D grid that bends as a matrix changes.
4. **Taylor series:** polynomials that hug a curve better as the degree grows.
5. **Mandelbrot with a linked Julia explorer:** a zoomable fractal, drawn on the graphics card.
6. **Galton board:** balls bouncing through pins, piling up into a bell curve.

Two more pieces, added with the toys they belong to:

- **Share by link** (D-003): the Fourier drawing and the Mandelbrot zoom can be shared as a link, with no server. A broken, tampered or oversized link opens the toy's default view.
- **One ad slot** (D-004): planned now, switched on after launch once the site has its own domain, together with a cookie consent banner and a privacy page.

Build order, one milestone each, deployed after each (D-002):

1. Page frame + Fourier epicycles
2. Matrix grid transformations + Taylor series
3. Mandelbrot + Julia
4. Galton board

## Out of scope for version one

- Accounts and logins.
- A server of our own: sharing is by link (D-003), and visit counting is Cloudflare's (D-005). No gallery, no database.
- Share links for the matrix, Taylor and Galton toys (D-003).
- Languages other than English.
- An offline or installable app: it's a web page only.
- Ads before the site has its own domain (D-004).
- Monte Carlo pi and the Ulam spiral: possible later toys.

## How we'll know it works

Pass or fail, checked before each milestone is deployed (D-005):

- The first download is under 150 KB (compressed), before any toy loads.
- Fourier and Galton run at a steady 60 frames a second in Chrome's phone emulation with 4x CPU slowdown (Mohannad has no mid-range Android phone).
- Matrix and Taylor stay at 60 frames a second while dragging, in the same emulation.
- Mandelbrot: the page stays responsive while zooming, and the picture sharpens in steps (rough first, then fine) instead of freezing.
- Lighthouse scores 95 or more on all four scores (Performance, Accessibility, Best Practices, SEO), measured with ads off.
- The axe accessibility check finds zero errors.
- CI is green.

In the background: Cloudflare Web Analytics counts visits, with no cookies. It is for Mohannad's own information, not a pass or fail test.
