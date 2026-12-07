# UX Audit — Balance Overview

**Audit date:** 2026-12-07  
**Primary user:** Supplier operators reviewing their transaction ledger  
**Status:** Source review and live browser walkthrough; not a participant usability study.

## Scope and method

This audit covers the single rendered frontend screen and its initial ledger, filters, pagination, empty/error/loading states, and transaction-details panel. The backend was consulted only to understand the values shown in the UI; REST and webhook behavior are not audited as user interfaces. Accessibility conformance is intentionally out of scope and is covered separately in `docs/audits/a11y.md`.

Evidence came from frontend source, the seeded transaction data returned by the local API, and a live Chromium walkthrough at desktop width (1440px) and an emulated 390 × 844 CSS-pixel viewport. The walkthrough sampled the initial list, `Sales`, `Payouts`, the empty `Balance Payments` filter, and a transaction-details panel. No users were recruited, so impacts below are reasoned user risks rather than measured task outcomes.

## Prioritized initiatives

### Medium — Filter changes and empty results give little feedback

**Evidence:** `FilterTabs` requests `styles.active` for the selected item, but `FilterTabs.module.css` defines no `.active` rule (`frontend/src/components/FilterTabs/FilterTabs.tsx:21-27`, `frontend/src/components/FilterTabs/FilterTabs.module.css:7-20`). In the live view, selected and unselected filters had the same white background and border. Selecting `Balance Payments` produced only `No transactions found.` (`frontend/src/components/BalanceOverview/BalanceOverview.tsx:91-100`); it did not identify the active filter or suggest what to do next. `Balance Payments` and `Other` are also vague category names without explanatory copy (`frontend/src/components/BalanceOverview/balanceUtils.ts:11-18`).

**User impact:** After changing a filter, a user can lose track of which subset is on screen. An empty view does not distinguish “nothing in this category” from “no ledger activity,” nor point toward a useful next action.

**Proposed fix:** Give the active filter a clear visual treatment. Make the empty message specific to the current selection and provide a simple way back to all transactions (for example, `No balance payments found. View all transactions`). Review category wording with supplier users; use a plain-language alternative such as `Incoming payments` only if it matches the business definition.

### Medium — Pagination does not show the user's position in the ledger

**Evidence:** The live API returned 32 transactions over four pages, but the UI shows only `Previous`, page numbers, and `Next` (`frontend/src/components/PageNavigation/PageNavigation.tsx:21-62`). `BalanceOverview` passes the page count but not the result count (`frontend/src/components/BalanceOverview/BalanceOverview.tsx:102-107`).

**User impact:** Users cannot tell how many transactions match the current filter or how much history remains, and must infer their position from page numbers alone.

**Proposed fix:** Add a compact result summary, such as `Showing 1–10 of 32 transactions`, updated for the active filter and page. Consider search or date-range controls only if supplier workflows show that page-by-page scanning is insufficient.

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
2. Prototype the active-filter treatment and result summary; test representative tasks such as identifying the selected subset and finding relevant transactions across pages.
3. Recheck the affected states at desktop and narrow viewport widths after changes. This audit found no horizontal overflow at the emulated 390px viewport; it is not evidence that every device or user task has been validated.

The findings are a heuristic UX review, not a usability certification. No application source was changed as part of this audit.