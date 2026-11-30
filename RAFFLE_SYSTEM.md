# Cash and snack raffle presentation

Google Sheets remains authoritative. `BLACK_FRIDAY` / `BF_FEED_V1` supplies the
active `RAFFLE_NUMBER` and `CURRENT` participants in source order. The dashboard
never derives a group from total sales, completes it, or writes to Sheets.

Raffles 1–10 have five numbered slots and a cash prize. Raffle 10 is sales 46–50.
Raffle 11 starts sales 51–54; subsequent raffles have four slots and snack prizes.
Empty slots, READY banner, and inline portrait cards share
this presentation metadata. Mobile retains horizontal participant cards.

## Compatible optional META fields

As with existing META rows, field names are in column B and values in column E:

- `RAFFLE_GROUP_SIZE`: 5 through raffle 10; 4 afterward.
- `RAFFLE_PRIZE_TYPE`: CASH or SNACKS.
- `RAFFLE_PARTICIPANT_COUNT`: must equal actual CURRENT records.
- `RAFFLE_READY`: true only when the current group is full and not completed.
- `RAFFLE_START_SALE` / `RAFFLE_END_SALE`: numbered positions of the active group.
- `RAFFLE_COMPLETED`: optional boolean reflecting the control checkbox.
- `RAFFLE_STATE`: optional IN_PROGRESS, READY, or COMPLETED.

Explicit conflicting metadata is rejected, retaining the last good snapshot
and marking it stale. An invalid feed cannot announce a new READY group.

Without these fields, group size/prize follow the documented raffle-number
boundary. CURRENT is already the control sheet's first unchecked group, so its
completion defaults false. Full CURRENT means READY, never COMPLETED. Checking
M advances the sheet formula/feed to the next unchecked group; the browser
follows that feed, without skipping a pending group even if total sales rise.
An explicit COMPLETED state hides the READY banner and waits for the feed's next group.
No local storage tracks raffle state, so refresh/restart always reads Sheets.

WINNER prizes remain exactly as supplied (blank prizes stay blank). Vacation
TICKET rows, weekly goals, the weekly date window, and importer behavior are
unchanged. The importer and ledger are not in this patch and were not rewritten.
No live checkboxes, formulas, date controls, or ledger rows were changed to test.

## Verification

- `node --test tests/raffle-state.test.cjs`
- `node tests/raffle-system.browser.cjs` (Playwright and Chromium required;
  set CHROMIUM_PATH if needed).

Tests cover raffle boundaries 9–15; explicit completion; sheet-controlled
9→10→11 transitions; snack 3/4 vs 4/4; five/four participant slots and inline portrait cards; source order; unchanged cash history and vacation tickets; extended
FRIDAY_END; extra total sales; restart; and mobile horizontal cards. Live
read-only compatibility was verified against raffle 10, five participants,
READY, cash. Appending live imports after a date-window extension is an
operational importer check, not executed by these display tests.

## Weekly recap and celebration screens

The recap emphasizes WEEKLY_VOLUME and WEEKLY_SALES and shows the top five
bookers from the existing weekly table. Historical winners stay in the feed
but their on-screen box was removed. The next raffle uses inline photo cards,
short names, certificates, and silhouettes; READY shows a banner within its
box. There is no full-screen readiness overlay and no slideshow interruption.

The vacation screen shows the actual X/goal inside a gold progress bar. Once
the feed reaches the goal, a subtle opacity animation adds a glow and the
screen congratulates ticket holders. A reduced-motion preference disables
that animation. The rules panel was removed, and tickets span the full width.
Ticket calculations, source date windows, and raffle group rules are unchanged.

## Theme source

Raffle presentation now lives in `js/themes/Black_Friday.js`; all seasonal
styles are in `css/themes/Black_Friday.css`. See `THEMES.md` for load order and
the other seasonal entry points. There are no separate raffle script/style
fragments to maintain.
