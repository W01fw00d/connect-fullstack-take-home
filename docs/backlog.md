# Bugfixes

## Bugs

- Issue: In `backend/src/main/java/com/challenge/transactions/domain/Transaction.java:119`, `setReferenceType` is not used by the upsert.
- Proposal: Confirm whether webhook snapshots are expected to set or update this field. If so, apply the incoming reference type in `applyWebhookSnapshot`; define explicitly whether an absent or null incoming value should preserve the existing value or clear it.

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

## API

- Issue: The API uses unversioned `/api/...` routes and its contract is documented manually, which can make backend/frontend drift harder to detect. Explicit versioning is most useful when clients need compatibility across independently deployed or breaking API changes; it may be unnecessary if this app's frontend and backend are always deployed together.
- Proposal: Adopt **OpenAPI 3** as the API contract and decide whether to generate it from the backend with **Springdoc** or maintain it contract-first. Expose interactive documentation with **Swagger UI** and generate frontend TypeScript types from the contract (for example, with `openapi-typescript`) to improve compile-time alignment. Generated types do not validate API responses at runtime. Add a versioned route such as `/api/v1` if client compatibility requirements justify it; versioning alone does not make breaking changes safe.

## Java

- Issue: The backend is pinned to **Java 21** and **Spring Boot 3.3.5**, whose documented Java compatibility does not include Java 25 or 27.
- Recommendation: Consider moving to **Java 25**, the current **LTS (Long-Term Support)**, as part of a coordinated **Spring Boot** upgrade to a release that officially supports it. The application code does not appear to require Java 21 specifically, but changing only the Java version would leave the project outside the current Spring Boot release's supported range. Update the CI and runtime baselines and verify the backend tests on Java 25. Java 27 is a viable choice when there is a specific need and the team accepts its non-LTS support and upgrade cadence; otherwise, prefer Java 25 as the production baseline.

## UX

- Sync filters and pagination state with URL parameters so users can link to or revisit a specific view. Define handling for invalid or out-of-range page numbers and unsupported filter values, and document whether the URL page is one-based (for example, `http://localhost:5173/balance?page=2&filter=sales`) if the UI uses zero-based indexing internally.
