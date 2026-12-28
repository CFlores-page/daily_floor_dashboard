# Today Dashboard — Midnight 2027

Production source of truth: `main` (the former `staging/black-friday` dashboard has been reconciled into it).

## Scope

The live Sales Arena includes the newer unit standings, portrait fitting, sales feed, and **6.4-second broadcast NEW SALE overlay**. New Year theming is decoration only and does not change sales data or event timing.

## New Year theme

- Active immediately and indefinitely unless explicitly disabled or reverted.
- `?newyear=0` disables the theme only in that browser; remove the URL parameter to restore it.
- `?preview=1` uses fixture data; pressing Space triggers a simulated sale.
- `css/themes/new_year_2027.css` supplies midnight-blue/gold styling, sparkling sale decorations, and a deeper sky.
- `js/themes/midnight_stars.js` inserts 30 sparse, independently twinkling stars behind content. The stars never intercept clicks.
- `js/themes/new_year_2027.js` sets the theme on by default.
- No external animation libraries or image assets. Reduced-motion preferences are respected.

## Controlled rollback

To remove **only the New Year theme**, remove its CSS and the two theme JS imports from `index.html` (or revert just the relevant theme commits). Do **not** revert the staging-to-main reconciliation merge: it contains newer dashboard functionality unrelated to the theme.

## Production checks

1. GitHub Pages publishes from `main`, then deploys the new commit successfully.
2. The 1920×1080 Samsung TV shows the complete dashboard without clipping.
3. Live metrics, unit colors, standings, Top Closer portrait and recent activity still update.
4. The overlay completes and exits after 6.4 seconds.
5. Check `?newyear=0` and `?preview=1` after deployment.
