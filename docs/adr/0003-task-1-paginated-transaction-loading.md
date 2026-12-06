# ADR 0003: Paginated transaction loading

- Status: Accepted
- Date: 2026-12-06

## Context

Task 1 requires the transaction API and frontend to support loading more than
the first 10 transactions. The existing list endpoint applies supplier,
transaction type, status, and fulfilment-date filters, then orders rows by
fulfilment date descending and transaction ID descending. The frontend only
exposes transaction-type tabs today, but the backend response must continue to
compose with all existing filters.

The existing `TransactionListResponse` contains only a `transactions` array.
The frontend fetches this response once and has no page state or navigation.
The test strategy recorded in ADR 0001 defers the pagination contract until
this Task 1 decision is made.

## Decision

### API contract

- Use zero-based page numbering: `page=0` is the first page.
- Return at most 10 transactions per response.
- Do not expose a caller-controlled page size. A fixed size of 10 is enforced
  by the backend.
- Reject a negative `page` value as HTTP 400.
- Preserve the existing `transactions` array field.
- Add pagination metadata to `TransactionListResponse`:
  - `number`: zero-based current page number
  - `size`: response page size
  - `totalElements`: total matching transactions
  - `totalPages`: total available pages
  - `first`: whether this is the first page
  - `last`: whether this is the last page
- For a page number beyond the final page, return HTTP 200 with an empty
  `transactions` array and correct result metadata.
- Keep all existing filters and the existing ordering:
  `fulfilmentDate DESC, id DESC`.

The pagination mechanism is offset-based Spring Data pagination. This is a
direct fit for page-number navigation and the challenge's in-memory H2
dataset. Concurrent writes can shift offset boundaries, so pagination does not
promise a snapshot of the result set across changing data.

### Daily balance contract

- Add `dailyClosingBalance` to each transaction in the response.
- For a transaction with a fulfilment date, its value is the cumulative balance
  for that date across the complete filtered result set, not just the current
  page. Transactions on the same date carry the same value.
- Apply the same supplier, type, status, `fromDate`, and `toDate` filters to
  both the transaction page and the balance calculation. The running balance
  starts at zero for the filtered result set; transactions before `fromDate`
  are not included as an opening balance.
- Calculate each transaction's balance impact using the existing frontend
  rules:
  - A FAILED PAYOUT contributes zero.
  - PAYOUT and PAYIN transactions subtract `netAmount`.
  - All other transaction types add `netAmount`.
  - A null `netAmount` contributes zero.
- For this task, balance amounts are assumed to be in EUR. Cross-currency
  aggregation and conversion are out of scope.
- Transactions without a fulfilment date remain in the response, are rendered
  separately as undated, and have a null `dailyClosingBalance`. They do not
  contribute to dated balances; do not substitute another date such as
  `created`.
- Fetch the transaction page and calculate balances using one grouped
  aggregate over the complete filtered result set, grouped by fulfilment date.
  Accumulate the daily totals from oldest to newest using `BigDecimal`, then
  attach each date's closing balance to the page transactions. Do not fetch
  every matching transaction entity or issue one query per transaction for
  this calculation.
- The page query and grouped aggregate for one response must read a consistent
  database snapshot. This does not guarantee a stable snapshot across separate
  page requests; the offset-pagination behavior above still applies.

### Frontend behavior

- Add Previous, numbered-page, and Next controls.
- Keep the page list bounded for large result counts, with ellipses and nearby
  page numbers rather than one button per page.
- Disable pagination controls while a page or filter request is loading.
- Keep the previous page's transaction data visible while a new page or filter
  result is loading.
- Reset to `page=0` when the supplier or transaction-type filter changes.
- Replace, rather than append, the visible transaction page.
- Use the API-provided `dailyClosingBalance`; do not calculate a closing
  balance from the visible page's transactions.
- A date group may be split across pages to preserve the 10-transaction limit.
  Repeat the normal date header and its API-provided closing balance on each
  page containing transactions for that date.
- Render transactions without a fulfilment date separately as undated.
- When loading, show an explicit loading state and retain the existing
  repository error treatment.
- Keep page and filter state in component/hook state. Do not add URL or
  deep-link synchronization in this task.

The full backend filter contract is not duplicated as new frontend controls:
Task 1 adds pagination to existing `type`, `status`, `fromDate`, and `toDate`
API parameters. The current frontend continues to expose only its existing
transaction-type tabs.

### React Query behavior

- Include supplier ID, filter, and page in the transaction query key.
- Cache each supplier/filter/page combination separately.
- Keep the previous page data available during a new query instead of
  clearing it immediately.
- Use response metadata to determine whether Previous/Next and numbered controls
  are available.

### Accessibility

- Render pagination in a `<nav aria-label="Transaction pagination">`.
- Use real `<button>` elements.
- Mark the current page with `aria-current="page"`.
- Disable Previous and Next at the first and last pages.
- Expose loading with a polite live status region.
- Keep all pagination controls keyboard operable.

## Consequences

- The API can return no more than 10 transactions to one caller at a time,
  while supporting access to the full result set through page numbers.
- Existing filter and date-boundary behavior remains unchanged; pagination
  composes with it.
- Correct daily closing balances are available even when matching transactions
  for a date span multiple pages. The balance calculation still accounts for
  the complete filtered result set on each request; database work grows with
  the number of matching transactions, while the application processes
  date-level aggregates rather than hydrating every matching transaction.
- Balances are derived when the list is read, so webhook updates to historical
  transactions are reflected without maintaining later balances.
- The frontend can navigate directly to bounded nearby pages and reset cleanly
  when filters change.
- Keeping previous data visible prevents a page switch from producing an
  unnecessarily blank table, while disabled controls prevent overlapping page
  requests.
- Offset pagination is straightforward but can skip or repeat rows if data
  changes while a user moves between pages.
- A negative page parameter is an invalid request. An overlarge but
  non-negative page is a valid request with no rows.
- Page/filter state is not shareable by URL until a later requirement explicitly
  introduces URL synchronization.

## Testing decisions

Backend MockMvc integration tests should cover:

- 10 or fewer rows on the first page and exactly 10 on a full first page.
- Second-page and final-page behavior for datasets larger than 10.
- Out-of-range page requests returning HTTP 200, zero transactions, and
  correct metadata.
- Negative page values returning HTTP 400.
- Combined supplier, type, status, and inclusive date filters producing
  correct pages and totals.
- Existing fulfilment-date-descending, ID-descending ordering across page
  boundaries.
- Transactions on a date split across pages receive the same closing balance,
  calculated from all transactions matching the request filters.
- The balance aggregation applies the same type, status, and date filters as
  the page, starts at zero for the filtered date range, and follows the
  documented impact rules, including failed payouts and null net amounts.
- Transactions without a fulfilment date have a null `dailyClosingBalance`
  and do not affect dated balances.

Frontend Vitest/React Testing Library tests should cover:

- Mapping supplier, filter, and page into separate query requests.
- Resetting to page 0 when the filter changes.
- Previous/Next and numbered navigation.
- Disabled controls for first/last pages and during loading.
- Retaining previous page data while a new page loads.
- Rendering the API-provided daily closing balance when a date group is split
  across pages, without recalculating it from the visible transactions.
- Rendering transactions without a fulfilment date as undated.
- Loading and error states.
- Pagination semantics and `aria-current="page"`.
