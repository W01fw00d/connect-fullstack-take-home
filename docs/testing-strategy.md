# Testing Strategy

## Goal

Use risk-based, incremental testing to establish a reliable baseline before
changing behavior, then add focused regression and feature coverage as later
tasks are implemented.

Tests should protect critical business rules, database behavior, API contracts,
and observable UI behavior. They should not be organized around raw coverage
percentages or trivial framework and getter behavior.

## Core principles

1. **Test the behavior with the most likely impact.**
   - Prioritize transaction filters, date boundaries, ordering, supplier
     isolation, webhook behavior, balance calculations, pagination, and
     user-visible states.
   - Do not spend disproportionate effort testing framework plumbing or
     simple delegation.

2. **Use the lowest test level that still covers the risk.**
   - Pure frontend functions are unit-tested.
   - JPA queries and database behavior are tested with H2 integration tests.
   - HTTP binding and response shape are tested with MockMvc.
   - React hooks and components are tested with Vitest and React Testing
     Library.
   - Add end-to-end tests only when a user workflow cannot be covered
     adequately by lower-level tests.

3. **Keep tests isolated and deterministic.**
   - Use small purpose-built fixtures instead of broad shared seed data.
   - Reset mocks and frontend network state between tests.
   - Isolate H2 state per test suite or test context.
   - Freeze time and control locale-sensitive assertions where needed.
   - Reset application state that could leak between tests.

4. **Measure usefulness, not coverage percentages.**
   - Do not introduce a global coverage gate for the challenge.
   - Prefer assertions that document a business rule or detect a likely
     regression.
   - A small suite with strong behavioral assertions is preferable to broad
     tests of implementation details.

## Test levels

Instead of the traditional Testing Pyramid approach, a Testing Trophy approach is chosen to determine testing levels priorities:

- Prioritise integration tests, because they often provide the best balance between confidence, maintenance cost, and realistic coverage.

### Backend unit tests

Use JUnit 5 and Mockito for small service decisions that can be exercised
without database infrastructure.

Mocking should not replace integration coverage for JPA queries. Unit tests
are most useful for isolated transformation or validation logic, while
MockMvc and H2 test framework and persistence behavior.

### Backend integration tests

Use Spring Boot test support, H2, and purpose-built data to test complex funtionality:

Use MockMvc for focused HTTP cases that verify request binding, status codes,
and response JSON shape.

### Frontend unit tests

Use Vitest for pure TypeScript functions and React Testing Library for
component behavior.

### Frontend integration/component tests

Test observable React behavior rather than implementation details.

Mock network calls and React Query state rather than depending on a running
backend.
