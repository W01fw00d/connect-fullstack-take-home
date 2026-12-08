# Accessibility Audit — Balance Overview (Post Task 4 Implementation)

- **Audit date:** 2026-12-07
- **Target:** WCAG 2.2 Level AA
- **Status:** Follow-up verification complete; remaining failures and unperformed checks are listed below. This is not a conformance certification.

This report follows the [baseline accessibility audit](./a11y.md) and records results after the Task 4 remediation work. It covers the Balance Overview UI only; backend REST and webhook endpoints are outside scope.

## Method

- Ran the frontend test suite with `npm test` in `frontend/`.
- Ran Lighthouse `13.7.0` with axe-core `4.14.1` in Headless Chrome `158.0.0.0` using default mobile emulation (412 × 823 CSS-pixel viewport).
- Audited the initial `All` / page 1 view, the `All` / page 2 view with cancelled transaction `ORD-10013`, and an empty `Balance Payments` result.
- Inspected the browser accessibility tree and used CDP keyboard events and viewport/media emulation for interaction checks. These are not substitutes for physical keyboard, screen-reader, 200% zoom, or operating-system high-contrast testing.

## Results

### Automated checks

- `npm test`: **58 tests passed** across 9 files. The jsdom dialog tests pass but do not validate native-browser focus containment.
- Lighthouse accessibility score: **100/100** in each of the initial, cancelled-status, and empty-result states.
- The sampled reports passed `landmark-one-main`, `button-name`, `target-size`, and `color-contrast`. The cancelled badge was visible on page 2 and passed the color-contrast audit. Sampled transaction-row targets measured 412 × 44 CSS pixels; at a 320 CSS-pixel viewport, the selected filter measured 85 × 44 CSS pixels.
- Lighthouse also reports `label-content-name-mismatch` for visible transaction-card icon text (for example `✕` or `💇`) omitted from the explicit `aria-label`. This audit has zero weight and does not lower the category score; it remains a finding despite the 100/100 scores. The empty state contains no transaction cards and has no such finding.

### Structure and names

The browser accessibility tree exposed a `main` landmark, level-one “Balance Overview” heading, level-two date headings, the “Transaction filters” group, and “Transaction pagination” navigation. Filter buttons expose their names and `aria-pressed` states. The cancelled row's accessible name includes its type, reference, amount, and status. The details overlay exposes a dialog named “Transaction Details” and a button named “Close transaction details.”

No screen reader was used. Accessibility-tree inspection verifies exposed roles and names only; it does not verify how a screen reader announces them.

### Keyboard interaction

- Space activation changed the selected filter and its `aria-pressed` state, including the empty `Balance Payments` result. Space on `Next page` advanced from page 1 to page 2.
- Space on a transaction row opened the dialog and initially focused Close. Escape dismissed it and restored focus to the transaction button.
- **Dialog focus containment failed:** while the native dialog remained open and matched `:modal`, Tab from Close moved focus to `BODY`; Shift+Tab returned focus to Close.
- **Enter activation failed:** during a complete CDP keyboard-event replay, Enter keydown opened the dialog, then the subsequent character event activated Close and left the dialog closed before keyup.
- These keyboard findings were observed in Headless Chrome, not confirmed using a physical keyboard.

### Empty-state announcement

The empty-state message “No transactions found.” is rendered as a plain `div` in `frontend/src/components/BalanceOverview/BalanceOverview.tsx`, without `role="status"` or `aria-live`. The empty view had zero live regions in the browser inspection. The message is visible, but its appearance is not announced automatically to assistive technology.

### Viewport, focus, and forced colors

- At 320 CSS pixels, `document.documentElement` and `body` were both 320 pixels wide, with no horizontal page overflow.
- The focused filter showed a 2px solid outline, and hit-testing its center point returned the focused control.
- Under `forced-colors: active` media emulation, the selected filter retained a visible focus outline. This was not a test in Windows High Contrast Mode.
- The `target-size` audit passed for the sampled view, and the measured targets above were at least 44 CSS pixels high.

## Remaining work and limitations

- Fix the transaction-button visible-text/name mismatch, prevent Enter from closing the newly opened dialog, contain Tab focus while the dialog is modal, and announce the empty result through a polite live region.
- Actual screen-reader testing, 200% browser zoom, and Windows High Contrast Mode were not performed. Browser media/viewport emulation does not replace these manual checks.
- Lighthouse scores cover only a subset of accessibility requirements and do not establish WCAG conformance. Do not claim conformance until the keyboard findings are resolved and the unperformed checks are completed.