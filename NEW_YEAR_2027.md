# Midnight 2027 — Sales Arena theme

Visual-only New Year reskin for the live `index.html` Sales Arena. No data adapter, Google Sheet ranges, event queue, standings calculations, or portrait behavior are modified.

## Activation and rollback

- **Active immediately by default** once this branch is deployed to the hosting branch.
- **No automatic expiration.** The theme persists until manually disabled or reverted.
- `index.html?preview=1` displays fixture data with the theme enabled; press **Space** to simulate the next sale.
- `index.html?newyear=0` temporarily disables the theme in the current browser, without changing the deployed code. Remove the parameter to restore the theme.
- `index.html?newyear=1` explicitly forces it on.
- **Permanent rollback:** revert the merge commit or remove the two theme imports from `index.html`.

## Design constraints

- Netcenter logo, Sales floor header, date, feed status and layout remain unchanged. No “MIDNIGHT 2027” slogan is added to the header.
- Champagne gold is decorative; Elite blue, Premier peach, Balfer green, and Loyalty lavender retain their original team identities.
- New-sale display still lasts five seconds and preserves existing deduplication and queue logic.
- No additional external requests, fonts, canvas rendering, or animation libraries.
- Reduced-motion preference hides sparkle animation.

## Verification

1. View live/sample mode at 1920×1080 and 1366×768, checking scoreboard, unit bars and recent-sale cards.
2. Simulate new sales with **Space** in sample mode; confirm event returns to the timeline.
3. Verify the top closer image and names are not obscured.
4. Test `?newyear=0` and `?newyear=1`.
5. Validate actual Samsung Tizen TV display and GitHub Pages deployment.

**Existing source timestamp correction** in `js/arena.js` is unchanged.
