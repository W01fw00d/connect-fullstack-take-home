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

### Frontend behavior

- Add Previous, numbered-page, and Next controls.
- Keep the page list bounded for large result counts, with ellipses and nearby
  page numbers rather than one button per page.
- Disable pagination controls while a page or filter request is loading.
- Keep the previous page's transaction data visible while a new page or filter
  result is loading.
- Reset to `page=0` when the supplier or transaction-type filter changes.
- Replace, rather than append, the visible transaction page.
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

Frontend Vitest/React Testing Library tests should cover:

- Mapping supplier, filter, and page into separate query requests.
- Resetting to page 0 when the filter changes.
- Previous/Next and numbered navigation.
- Disabled controls for first/last pages and during loading.
- Retaining previous page data while a new page loads.
- Loading and error states.
- Pagination semantics and `aria-current="page"`.
