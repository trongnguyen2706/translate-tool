# Popup stability — extension 0.2.3

Clicking Look up previously showed a short loading card and repeatedly
repositioned it as the definition, meaning picker and saved-word status changed
its height. For an above-word popup, that moved the heading upwards. Each saved
status response also replaced the entire popup content, discarding focused
controls and scroll state.

The card now reserves an opening area and pins its top/left coordinates for the
current word. Content grows within the remaining viewport space; overflow
scrolls inside the card. The initial loading state includes the footer, and a
stable scrollbar gutter prevents text rewrapping when scrolling becomes needed.
Only resizing/fullscreen changes explicitly reanchor an already-open card.

Saved status updates patch the status, Save button and optional existing-meaning
control. They do not replace the definition, meaning picker or expanded details.
Superseded status requests are ignored. Intentional content changes preserve
the card's scroll position. The short opacity-only entrance respects the user's
reduced-motion preference.

## Activate

1. Reload Phrasebook 0.2.3 at `chrome://extensions`, keeping the same unpacked
   `artifacts/extension` directory and ID.
2. Refresh the website/YouTube tabs, then select a word and click Look up.

No dictionary download, SQL migration or settings reset is required for this
UI-only update.

## Verification

Run `npm run test:extension-ui`, open `http://127.0.0.1:3001/`, and use both
**Run interaction checks** and **Run popup stability checks**. The stability
case selects page text and clicks the real Look up button, delays dictionary
and account responses, and samples card bounds at all four viewport corners.
It opens the meaning picker before the account response to check DOM identity,
keyboard focus, scrolling, and viewport containment.

- Original code: maximum measured vertical drift approximately 327 CSS pixels;
  account responses replaced the meaning controls and lost focus.
- Updated code: 0-pixel horizontal/vertical drift at all four corners, both in
  the default desktop window and at 360 × 480; controls/focus/scroll preserved.
- Existing 68 interaction checks, 17 Node extension tests and lint pass. The
  Impeccable detector reports no findings for the changed content script.

Recorded results: [popup-stability-2026-11-11.json](popup-stability-2026-11-11.json).
These checks use the real content script with simulated Chrome, video and
account APIs. They measure layout stability, not a production frame-rate
guarantee or a live installed-extension/Google sign-in test.
