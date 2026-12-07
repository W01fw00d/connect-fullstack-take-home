# UX Audit — Balance Overview

**Audit date:** 2026-12-07  
**Primary user:** Supplier operators reviewing their transaction ledger  
**Status:** Source review and live browser walkthrough; not a participant usability study.

## Scope and method

This audit covers the single rendered frontend screen and its initial ledger, filters, pagination, empty/error/loading states, and transaction-details panel. The backend was consulted only to understand the values shown in the UI; REST and webhook behavior are not audited as user interfaces. Accessibility conformance is intentionally out of scope and is covered separately in `docs/audits/a11y.md`.

Evidence came from frontend source, the seeded transaction data returned by the local API, and a live Chromium walkthrough at desktop width (1440px) and an emulated 390 × 844 CSS-pixel viewport. The walkthrough sampled the initial list, `Sales`, `Payouts`, the empty `Balance Payments` filter, and a transaction-details panel. No users were recruited, so impacts below are reasoned user risks rather than measured task outcomes.

The additions in this update are source-based proposals reflecting the design decisions recorded below; they were not separately verified in a new live walkthrough or participant study.

## Prioritized initiatives

### Medium — Filter changes and empty results give little feedback

**Evidence:** `FilterTabs` requests `styles.active` for the selected item, but `FilterTabs.module.css` defines no `.active` rule (`frontend/src/components/FilterTabs/FilterTabs.tsx:21-27`, `frontend/src/components/FilterTabs/FilterTabs.module.css:7-20`). In the live view, selected and unselected filters had the same white background and border. Pagination uses a 4px radius and a dark selected-page fill, unlike the 20px filter-tab radius (`frontend/src/components/PageNavigation/PageNavigation.module.css:10-24`). Selecting `Balance Payments` produced only `No transactions found.` (`frontend/src/components/BalanceOverview/BalanceOverview.tsx:91-100`); it did not identify the active filter or suggest what to do next. `Balance Payments` and `Other` are also vague category names without explanatory copy (`frontend/src/components/BalanceOverview/balanceUtils.ts:11-18`).

**User impact:** After changing a filter, a user can lose track of which subset is on screen. An empty view does not distinguish “nothing in this category” from “no ledger activity,” nor point toward a useful next action.

**Proposed fix:** Give the active filter a clear visual treatment and use a shared 20px pill shape and selected/unselected styling for filters and pagination, reusing the current dark selected-page fill; keep disabled navigation visually distinct. Make the empty message specific to the current selection and provide a simple way back to all transactions (for example, `No balance payments found. View all transactions`). Review category wording with supplier users; use a plain-language alternative such as `Incoming payments` only if it matches the business definition.

### Medium — Pagination does not show the user's position in the ledger

**Evidence:** The live API returned 32 transactions over four pages, but the UI shows only `Previous`, page numbers, and `Next` (`frontend/src/components/PageNavigation/PageNavigation.tsx:21-62`). `BalanceOverview` passes the page count but not the result count (`frontend/src/components/BalanceOverview/BalanceOverview.tsx:102-107`). The navigation follows the list in normal document flow and has no sticky or fixed positioning (`frontend/src/components/BalanceOverview/BalanceOverview.tsx:91-107`, `frontend/src/components/PageNavigation/PageNavigation.module.css:1-8`), so its screen position varies with the number of visible results and it scrolls out of view with long lists.

**User impact:** Users cannot tell how many transactions match the current filter or how much history remains, and must infer their position from page numbers alone.

**Proposed fix:** Add a compact result summary, such as `Showing 1–10 of 32 transactions`, updated for the active filter and page. Keep pagination in a compact bar pinned to the viewport bottom on desktop and narrow screens, including short result sets, and reserve enough space so it does not cover the final transaction. Consider search or date-range controls only if supplier workflows show that page-by-page scanning is insufficient.

### Medium — Add consistent breathing room to controls and ledger rows

**Evidence:** The global stylesheet resets margins and padding to zero (`frontend/src/App.css:41-47`). The app shell and `BalanceOverview` container define no inner page gutters (`frontend/src/App.css:57-60`, `frontend/src/components/BalanceOverview/BalanceOverview.module.css:1-4`). Filter buttons define no padding (`frontend/src/components/FilterTabs/FilterTabs.module.css:7-16`), and transaction rows and date-group headers also define no inner padding (`frontend/src/components/TransactionCard/TransactionCard.module.css:1-10`, `frontend/src/components/TransactionsList/TransactionsList.module.css:14-20`). Pagination buttons do have padding and date groups have gaps, so spacing is inconsistent rather than absent everywhere (`frontend/src/components/PageNavigation/PageNavigation.module.css:10-19`, `frontend/src/components/TransactionsList/TransactionsList.module.css:1-5`).

**User impact:** Controls and ledger content can feel cramped, making the visual hierarchy harder to scan and the screen less polished.

**Proposed fix:** Apply a consistent rhythm using the existing spacing tokens: add page-edge gutters and padding to filter controls, transaction-row content, and date-group headers. Preserve the current date-group cards and divider-separated rows rather than splitting each transaction into a separate card.

### Medium — Make transaction details full-screen on narrow screens

**Evidence:** The details panel is full-height with a width of 420px and `max-width: 100%`, but has no narrow-screen breakpoint (`frontend/src/components/TransactionDetails/TransactionDetails.module.css:10-19`). It already fills a 390px viewport; at widths above 420px it remains 420px wide, leaving part of the underlying screen visible.

**User impact:** On narrow screens, the partial-width drawer can feel like an incomplete transition when the intended task is to inspect one transaction's details.

**Proposed fix:** Make the panel full-screen at viewport widths up to 600px and retain the side-panel presentation on wider screens. The existing 390px layout already occupies the full width, so validate the change particularly between 421px and 600px.

### Medium — Make transaction loading transitions unmistakable

**Evidence:** During `isLoading` or `isFetching`, the screen inserts an inline `Loading transactions...` status (`frontend/src/components/BalanceOverview/BalanceOverview.tsx:28-33, 78-83`). Previous query results are retained while a new page or filter loads (`frontend/src/hooks/useTransactions.ts:25-30`), and remain rendered underneath the status (`frontend/src/components/BalanceOverview/BalanceOverview.tsx:91-100`). There is no page-wide translucent overlay.

**User impact:** The inline message is easy to overlook and does not visually communicate that interaction is paused; previous results remain fully visible while the request is in progress, despite the explanatory status text.

**Proposed fix:** For every transaction fetch, show a fixed, viewport-centered loading message over a translucent gray layer and prevent interaction until the request finishes. Keep the previous results visible but dimmed underneath the layer so users retain context.

### Low — Add a recognizable browser-tab icon

**Evidence:** `frontend/index.html` sets the page title but contains no favicon reference (`frontend/index.html:1-13`), and there are no existing files under `frontend/public/`.

**User impact:** The browser tab lacks the app's appointment identity, making it less recognizable among open tabs or when revisiting it.

**Proposed fix:** Create a stable static favicon inspired by the appointment emoji `💇`, designed to remain recognizable at small tab sizes, and reference it from the document head.

## Non-prioritized initiatives

The following observations remain documented but are not current implementation priorities. The date-group figure, transaction summary, and details date are deferred pending product decisions; the initial-load retry is considered an edge case.

### Requires product decision — The date-group figure can be mistaken for an account balance

**Evidence:** The date-group header renders `dailyClosingBalance` as a bare currency value with no label (`frontend/src/components/TransactionsList/TransactionsList.tsx:31-37`). The backend calculates that running figure using the currently selected transaction type (`backend/src/main/java/com/challenge/transactions/service/TransactionService.java:63-74`; `backend/src/main/java/com/challenge/transactions/repository/TransactionRepository.java:54-80`). In the live `Payouts` view, a header showed `-€991.50` alongside a positive `€307.25` payout; the figure changed with the filter.

**User impact:** A supplier trying to understand their balance cannot tell whether the header is an account closing balance, a filtered running balance, or a date subtotal. Its direction and value can appear to contradict the transaction directly below it.

**Proposed fix:** Confirm the intended meaning with the product/accounting owner before changing calculations. Then label the figure in plain language and make its calculation match that meaning. If the intended figure is the account balance, calculate it independently of the visible type filter; if it is filter-specific, say so; if no definition is agreed, remove it until one is.

### Requires product decision — The list hides the information users need to recognize a transaction

**Evidence:** Ordinary order rows use the generic label `Appointment` (`frontend/src/components/TransactionCard/transactionCardUtils.ts:22-30`). The card then prefers `reference` over `description` (`frontend/src/components/TransactionCard/TransactionCard.tsx:31-36`). In the live list, entries therefore read like `Appointment` / `ORD-10024`; a meaningful service name such as `Eyebrow Tinting` appears only after opening the details panel.

**User impact:** Users reviewing or reconciling activity cannot distinguish similar sales at a glance and may need to open multiple records to find the service or transaction they want.

**Proposed fix:** Confirm with the product owner which transaction details should appear in the summary row before changing its information hierarchy. If a human-readable description is selected as the primary label, keep transaction type and reference as secondary context, with a deliberate fallback when no description is available.

### Edge case — The initial error asks users to retry but offers no retry action

**Evidence:** The error says `Unable to load transactions. Please try again.` (`frontend/src/components/BalanceOverview/BalanceOverview.tsx:85-89`). On an initial failure there is no transaction data, so `totalPages` is zero and `PageNavigation` returns no controls (`frontend/src/components/BalanceOverview/BalanceOverview.tsx:102-107`; `frontend/src/components/PageNavigation/PageNavigation.tsx:17-20`). The user is told to try again without an on-screen way to do so.

**User impact:** Users may refresh the whole page or assume the screen cannot recover, especially if the failure is temporary.

**Proposed fix:** Keep retry as a possible recovery enhancement, but do not prioritize it unless initial-load failures or user feedback show this edge case warrants dedicated UI.

### Requires product decision — The details date is formatted differently and its meaning is unclear

**Evidence:** The list formats dates as `Yesterday` or `Sat, 5 Dec 2026` (`frontend/src/components/BalanceOverview/balanceUtils.ts:46-62`), while details displays the raw `fulfilmentDate` under the generic label `Date` (`frontend/src/components/TransactionDetails/TransactionDetails.tsx:54-60`).

**User impact:** Moving from a row to its details changes the date format, and users cannot tell whether the date refers to service fulfilment or when the financial entry was posted.

**Proposed fix:** Once the intended date meaning is confirmed, name it explicitly (for example, `Service date` or `Posted date`) and use a consistent, human-readable format in both the list and details.

## Deferred product decisions

The audit deliberately does not choose product or financial semantics that are absent from the product context. Resolve these before revisiting the related non-prioritized initiatives:

- Is the prominent transaction-card `Amount` the gross customer charge or the supplier's net ledger impact? Details currently show both `Amount` and `Net Amount` (`frontend/src/components/TransactionDetails/TransactionDetails.tsx:50-63`).
- Should the date-group figure be the account balance, a filtered running balance, or a per-day subtotal?
- Which transaction details should be surfaced in the list so supplier operators can recognize an entry without opening it?
- Does the displayed transaction date mean service/fulfilment date or posting/settlement date?

These decisions are not part of the current implementation priorities. If product review reopens the related initiatives, confirm the definitions with the product/accounting owner and supplier operators before changing labels, totals, or the information hierarchy.

## Recommended follow-up

1. Validate category wording and filter/empty-state feedback with the product owner and representative supplier operators.
2. Prototype the shared filter/pagination states, result summary and pinned position, consistent spacing, narrow-screen details panel, and loading overlay; test representative ledger-review tasks.
3. Check the favicon and affected states at desktop and narrow viewport widths after changes. This audit found no horizontal overflow at the emulated 390px viewport; it is not evidence that every device or user task has been validated.

The findings are a heuristic UX review, not a usability certification. No application source was changed as part of this audit.