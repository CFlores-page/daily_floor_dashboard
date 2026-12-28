# Theme entry points

Each seasonal theme has one stylesheet in `css/themes/` and one JavaScript
entry point in `js/themes/`:

| Theme | CSS | JavaScript |
| --- | --- | --- |
| Black Friday / Cyber Monday | `Black_Friday.css` | `Black_Friday.js` |
| Día de Muertos | `Dia_de_Muertos.css` | `Dia_de_Muertos.js` |
| Halloween | `Halloween.css` | `Halloween.js` |

The current `index.html` uses the standard blue daily dashboard and loads no
seasonal theme. Its shared `css/new-sale.css` and `js/new-sale.js` retain the
sale broadcast animation. The Black Friday theme is archived but available; it includes
the current Cyber Monday branding, sale broadcast card, raffle metadata,
recap, vacation tickets, roster portraits, mobile controls, slideshow, effects,
and Samsung compatibility fixes. Named section comments preserve the original
CSS cascade and JavaScript dependency order without separate source fragments,
imports, a bundler, or a build step.

Shared dashboard files remain outside the themes: `arena.css`, `arena.js`,
`arena-preview.js`, `portrait-fit.js`, and the archived `main.css` and
`dashboard.js`. Shared data and portrait logic are not duplicated per season.

## Script loading

Load preview and portrait helpers, then `js/themes/Black_Friday.js`, then
`arena.js`. The theme creates the new-sale overlay immediately so Arena can
use it. Other theme controllers initialize at DOMContentLoaded, after Arena's
script has executed. When injected into an already loaded page (as in the
browser tests), they initialize immediately. The pure raffle presentation
model is also exported for Node tests; requiring the file in Node does not
start DOM or network code.

Día de Muertos retains the archived papel picado and ambience scripts. Its CSS
includes the Halloween base it historically depended on, followed by DDM styles
and TV compatibility fixes, so it needs no second seasonal stylesheet.
Halloween currently has CSS styling only; its JS file is an explicit empty
entry point rather than invented behavior. Both archived themes target the
older dashboard markup, not the Sales Arena layout; consolidation does not
activate or port them.

CSS stays at the original directory depth, preserving relative asset URLs.
Theme images remain in `assets/themes/`. Do not load multiple seasonal themes
at once. Edit the relevant section inside the single theme file.

## Verification

- `node tests/raffle-state.test.cjs`
- `node tests/raffle-system.browser.cjs`
- `node --check js/themes/Black_Friday.js`
- `node --check js/themes/Dia_de_Muertos.js`
- `node --check js/themes/Halloween.js`

The browser suite exercises both complete-page loading and direct theme
injection, including cash/snack boundaries, READY banners, portraits, ticket
celebration, slideshow initialization, desktop sizing, and phone overflow.
