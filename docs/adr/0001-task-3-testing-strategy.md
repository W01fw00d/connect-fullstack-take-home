# ADR 0001: Task 3 testing strategy

- Status: Accepted
- Date: 2026-12-05

## Context

Task 3 requires tests that add confidence in the highest-risk behavior without
optimizing for a numeric coverage target. The backend currently has no test
dependencies or test suite. The frontend also has no test runner or testing
libraries.

The triage sequence establishes tests as the baseline before later work:

1. Add tests for existing behavior.
2. In Task 2, add a webhook regression test and fix the upsert bug.
3. Add pagination tests after selecting a pagination contract.
4. Address UX and accessibility issues.

The most important backend behaviors are service and repository logic,
webhook create/update behavior, HTTP request binding, filters, date boundaries,
and result ordering. Composite upsert identity is a Task 2 regression concern.
Mock-only tests would not verify JPA queries or database
behavior, so integration coverage is required.

The frontend has user-visible loading, error, and empty states; filter
state and request mapping; balance and transaction utilities; and transaction
detail expansion. It does not need end-to-end infrastructure for the initial
baseline.

## Decision

### Test tooling

Add JUnit 5 and Spring Boot test support to the backend, including Mockito,
H2, and MockMvc through the Spring test dependencies. Use JUnit 5 for unit
and integration tests.

Add Vitest and React Testing Library with its required DOM support to the
frontend. Use Vitest for test discovery and execution and Testing Library for
rendering and interaction assertions.

### Backend test scope

Use isolated `@SpringBootTest` tests against H2 to verify repository and
service behavior. Purpose-built small datasets are preferred over the full seed
data because they make ordering and filter assertions unambiguous.

The baseline suite should cover:

- Supplier isolation.
- Independent and combined type/status filters.
- Inclusive start and end date boundaries.
- Ordering by fulfilment date descending and ID descending.
- Webhook create behavior.
- Update behavior for an existing transaction.
- Invalid enum values and malformed fulfilment dates, if they are supported
  as explicit API contract behavior rather than broadened validation scope.
- MockMvc HTTP status and response shape for focused controller cases.

The baseline suite does not add the webhook upsert bug reproduction or fix.
That work belongs to Task 2: a regression test should use the same `sourceId`
for both an ORDER and a PAYOUT and require two distinct records. This verifies
that `sourceId` is scoped by transaction type and prevents upsert lookup from
matching rows across types.

Baseline tests should run green before Task 2 adds the failing regression test
and changes the upsert implementation.

### Frontend test scope

The frontend baseline should cover:

- Loading, error, and empty states.
- Filter tab state and filter-to-request mapping.
- Transaction type/status mapping.
- Balance and transaction-card pure utilities.
- Transaction detail expansion.
- `useTransactions` loading, success, and error behavior.

Tests should mock network calls and reset mock state between tests. Date range
input behavior is outside the initial baseline because that input is not
currently part of the agreed critical test frontier.

#### Complex balance utility functions

`frontend/src/components/BalanceOverview/balanceUtils.ts` is a high-value
frontend unit-test target. Its grouping and balance calculations are pure
functions, but they combine several branches and maintain state across
collections.

The focused `balanceUtils.test.ts` should be co-located with the utility and
use a small typed `TransactionEntry` factory plus purpose-built fixtures. It
should directly test:

- `groupTransactionsByDate`:
  - exact grouping by `fulfilmentDate`;
  - preservation of input transaction order within a date;
  - no mutation of the input array or transaction objects;
  - an empty result for an empty input.
- `getDateGroupTotal`:
  - normal ORDER and OTHER transactions add `netAmount`;
  - PAYIN adds no positive balance and instead subtracts `netAmount`;
  - PAID payout subtracts `netAmount`;
  - FAILED payout contributes zero;
  - an empty group contributes zero.
- `computeClosingBalances`:
  - accumulation from oldest date to newest date;
  - preservation of newest-first date-key insertion order in the returned map;
  - same-day totals included before a date's closing balance;
  - no mutation of the grouped `Map` or its transaction arrays;
  - an empty map produces an empty result.
- `getBalanceFilterItems`:
  - exact labels and `TransactionFilter` values, including their current
    ordering.
- `formatCurrency`:
  - visible formatting for zero, positive, negative, and thousands values.
- `formatDate`:
  - deterministic Today and Yesterday labels;
  - deterministic ordinary-date formatting;
  - use of frozen time and a fixed runtime environment to avoid clock and
    locale drift.

`fulfilmentDate` should be treated as an opaque ISO date key for grouping and
closing-balance tests. Malformed or missing dates are not given a fallback
contract unless runtime validation or domain behavior is added separately.

Monetary totals use the existing `number` representation and seed data in
two-decimal units. Tests should use cents-aware tolerance, for example
`toBeCloseTo(..., 2)`, for decimal aggregates rather than relying on binary
floating-point exactness. This ADR does not introduce integer-cent storage,
currency decimal parsing, rounding rules, or fractional-cent behavior.

Utility tests should verify calculations independently. Add one focused
`TransactionsList` test to verify that grouping and closing balances are wired
into date sections and displayed totals. Utility coverage alone would not
detect a props, keying, memoization, or rendering regression.

### Pagination

Task 3 will not freeze a pagination request or response contract before
pagination is implemented in Task 1. Existing behavior is tested first against
the current unpaginated response. Once Task 1 selects a pagination approach,
that contract and the frontend controls/loading states are added to the suites
and the existing baseline tests are adapted if necessary.

### Execution and quality

Keep repeatable local commands:

- Backend: `mvn test`
- Frontend: an npm test script using Vitest

Do not add a global coverage percentage gate or CI configuration as part of
Task 3. Behavior-critical assertions and test maintenance value are preferred
over coverage metrics. CI and coverage enforcement may be added separately
when the repository has an established automation decision.

## Consequences

This strategy provides baseline regression protection for JPA queries,
webhook create/update behavior, filters, ordering, and the highest-risk
frontend behavior without requiring infrastructure that is disproportionate
to the challenge. Composite webhook identity remains a Task 2 responsibility
and is covered by a dedicated regression test during that task.

It introduces test dependencies and fixture setup, but keeps tests focused and
isolated. MockMvc tests complement integration tests where HTTP binding is
distinct from service behavior.

Because pagination has no fixed contract, the suite will initially document
existing behavior rather than prematurely testing an implementation choice.

The absence of a coverage gate allows the suite to remain behavior-oriented,
while repeated use of purpose-built fixtures reduces cross-test coupling and
diagnostic difficulty.
