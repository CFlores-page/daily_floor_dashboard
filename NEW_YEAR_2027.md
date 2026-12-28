# Midnight 2027 — seasonal Sales Arena reskin

This is a purely visual theme for the existing `index.html` Sales Arena. No data-fetching, Google Sheet ranges, sale-event queue, leaderboard math, or closer portrait behavior is modified.

## Schedule and preview

- Active in the **America/Mexico_City** timezone from **December 29, 2026 through January 4, 2027**, inclusive.
- Use `index.html?preview=1&newyear=1` for sample data with the seasonal theme forced on.
- Use `index.html?newyear=0` to disable the theme temporarily.
- It switches off automatically on January 5, 2027; no merge/revert needed.

## Design constraints

- Original Netcenter logo, Sales floor text, date, feed status and header layout stay unchanged.
- Gold is an accent for the holiday, never a replacement for Elite blue, Premier peach, Balfer green or Loyalty lavender.
- Sale celebration retains the existing **five-second** timing. CSS-only decorative sparks do not affect the sale queue.
- No external assets, fonts, animation libraries, or additional requests.
- Reduced-motion preference removes the spark animation.
- CSS is scoped to `.new-year-2027` so ordinary appearance remains unchanged outside the date window.

## Review checklist

1. Preview at 1920×1080 and 1366×768; confirm full KPI figures and five recent-sale cards remain visible.
2. In sample mode, press Space to trigger the next sale; verify sparkle appears only for a new sale and exits with the existing event.
3. Verify four unit colors, relative bar lengths, closer picture, and overlays are unchanged.
4. Check `?newyear=0`, `?newyear=1`, and the automatic date window.
5. Validate on the actual Samsung Tizen/Chromium 85 device before merging to production.

**Note:** The source timestamp compensation in `js/arena.js` remains unchanged and should be independently removed when the source clock is repaired.
