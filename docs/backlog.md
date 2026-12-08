# Bugfixes

## Bugs

- Issue: In `backend/src/main/java/com/challenge/transactions/domain/Transaction.java:119`, `setReferenceType` is not used by the upsert.
- Proposal: Confirm whether webhook snapshots are expected to set or update this field. If so, apply the incoming reference type in `applyWebhookSnapshot`; define explicitly whether an absent or null incoming value should preserve the existing value or clear it.

---

- Issue: `fulfilment_date` is nullable, but `TransactionEntryDto.from` converts it to a string without null handling, which can fail when listing a transaction without a date.
- Proposal: Either require a fulfilment date or handle null safely in the response mapping.

---

- Issue: `SUPPLIER_ID` is hardcoded in the source and exposes a backend-internal identifier to the frontend. An identifier is not necessarily a secret, especially if it is already visible to the client or required for client requests.
- Proposal: Review whether the frontend needs this configuration; externalize it if it varies by deployment, while recognizing that frontend configuration is still visible to users.

## Performance (React)

- Issue: `TransactionsList` rerenders when modal state changes in its parent.
- Proposal: Investigate isolating modal state/rendering or memoizing the list with stable props. **React Context** may simplify sharing modal state and reduce prop drilling, but context alone does not prevent rerenders: consumers rerender when the context value changes. A state library such as **Zustand** or **Redux Toolkit** may be unnecessary for this case.

---

- Issue: `groupTransactionsByDate` is memoized by the `transactions` array identity, so in-place mutations are not detected and can leave the grouping stale.
- Proposal: Keep transaction updates immutable by creating a new array when transactions change and new objects for changed transactions. Evaluate **React Compiler** separately if useful; it requires build configuration and is not enabled just by upgrading to **React 19**, so upgrading React solely to remove this `useMemo` is not recommended.

# Improvements

## Testing

- Implement end-to-end tests that cover the core application flow with the frontend, backend, and H2 database running together. **Playwright** is a suitable browser-testing tool.

## Java

- Issue: The backend is pinned to **Java 21** and **Spring Boot 3.3.5**, whose documented Java compatibility does not include Java 25 or 27.
- Recommendation: Consider moving to **Java 25**, the current **LTS (Long-Term Support)**, as part of a coordinated **Spring Boot** upgrade to a release that officially supports it. The application code does not appear to require Java 21 specifically, but changing only the Java version would leave the project outside the current Spring Boot release's supported range. Update the CI and runtime baselines and verify the backend tests on Java 25. Java 27 is a viable choice when there is a specific need and the team accepts its non-LTS support and upgrade cadence; otherwise, prefer Java 25 as the production baseline.

---

- Add Bean Validation to webhook payloads and a global exception handler that returns consistent Problem Details for invalid input and expected persistence conflicts.

## SQL

- Validate listing query plans against realistic data and the production database; consider a composite index on `(supplier_id, fulfilment_date, id)` for filtering and sorting. Manual EXPLAIN of the supplier-filtered listing query on the H2 seed data used `idx_transactions_supplier`; it did not show `idx_transactions_fulfilment`.

- Reduce daily-balance aggregation cost if profiling shows it is significant; consider projecting only required page fields or moving running-balance calculation into the database.

- Consider keyset pagination for transaction listing if deep-page performance becomes a concern. Use the last row's `(fulfilment_date, id)` as a cursor, with deterministic ordering and explicit handling for nullable fulfilment dates. This avoids scanning past increasingly large offsets and suits sequential next/previous navigation, but requires a cursor-based API and does not naturally support arbitrary page-number jumps. Keeping total-page metadata may still require a count query.

## API

- Issue: The API uses unversioned `/api/...` routes and its contract is documented manually, which can make backend/frontend drift harder to detect. Explicit versioning is most useful when clients need compatibility across independently deployed or breaking API changes; it may be unnecessary if this app's frontend and backend are always deployed together.
- Proposal: Adopt **OpenAPI 3** as the API contract and decide whether to generate it from the backend with **Springdoc** or maintain it contract-first. Expose interactive documentation with **Swagger UI** and generate frontend TypeScript types from the contract (for example, with `openapi-typescript`) to improve compile-time alignment. Generated types do not validate API responses at runtime. Add a versioned route such as `/api/v1` if client compatibility requirements justify it; versioning alone does not make breaking changes safe.

## Frontend

- The frontend has no linter. Consider adding **ESLint** for checks TypeScript and Prettier do not provide, especially React Hooks rules and suspicious code patterns; expose it through a `lint` script.

---

- Sync filters and pagination state with URL parameters so users can link to or revisit a specific view. Define handling for invalid or out-of-range page numbers and unsupported filter values, and document whether the URL page is one-based (for example, `http://localhost:5173/balance?page=2&filter=sales`) if the UI uses zero-based indexing internally.

## Accessibility

- Issue: Empty-filter results are not announced to assistive technology.
- Proposal: Add a polite live region or status announcement to the “No transactions found.” empty state in `frontend/src/components/BalanceOverview/BalanceOverview.tsx`, and include the active filter in the result summary where useful.

---

- Issue: Native transaction-details dialog behavior has keyboard defects.
- Proposal: Fix Tab focus containment while the dialog is modal and prevent Enter key activation from closing the newly opened dialog. Verify the behavior in a physical browser, because jsdom and CDP-only keyboard checks do not fully represent screen-reader and keyboard use.

---

- Issue: Transaction-card accessible names can differ from the visible text they describe.
- Proposal: Ensure the explicit `aria-label` in `frontend/src/components/TransactionCard/TransactionCard.tsx` includes or matches all meaningful visible transaction information, or remove redundant text from the label while preserving the transaction type, reference, amount, and status.
