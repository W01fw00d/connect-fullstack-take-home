# Bugfixes

## Bugs

- Issue: In `backend/src/main/java/com/challenge/transactions/domain/Transaction.java:119`, `setReferenceType` is not being used by the Upsert.
- Fix: It would be expected to be called in `applyWebhookSnapshot`, so this field can be set or updated.

---

- Issue: `SUPPLIER_ID` should probably be a secret and not hardcoded in the source code, as we are exposing a BE internal ID.
- Proposal: It's not a big security risk as it's an ID used to do API calls so it's exposed anyway, but it would be a sensible choice to review the need to expose it, in any case.

## Performance (React)

- Issue: `TransactionList` component should not rerender on modal open/close
- Proposal: Avoid storing state on a common parent component. Use a **React Context** to store the modal state, which would be only accesed by `TransactionDetails` (dialog) and `TransactionCard`. This would also reduce **prop drilling**. A library like **Zustand** or **Redux Toolkit** could also be used, althought it might be overkill to include them just for this reason alone.

---

- Issue: Use of `useMemo`, which depends of fetched data mutating.
- Proposal: with **React 19**, **React Compiler** was introduced. It automatically memoizes
  eligible calculations and component work. This could be a motivation for upgrading current project version from **React 18**.

# Improvements

## Testing

- Implement End-to-End tests that cover the core flow of the App. This tests will run real FE, BE and H2 DDBB instances. PlayWright is a good testing library for this job, and it would also allow us to have component tests that human devs could check visually.

- Visual regression tests based on screenshots. They are considered overkill for this project.

## API

- Issue: The API uses unversioned `/api/...` routes and its contract is documented manually, which makes breaking changes harder to manage and can cause the backend and frontend to drift.
- Proposal: Introduce an explicit API version (for example, `/api/v1`) and define the endpoints and schemas with **OpenAPI 3**, using **Springdoc** to expose the schema and **Swagger UI** for interactive documentation. Treat the API contract as the source of truth and generate TypeScript types for the frontend from it (for example, with `openapi-typescript`). This would make API changes more visible and help ensure frontend request and response types stay aligned with the backend.

## Java

- Issue: The backend is pinned to **Java 21** and **Spring Boot 3.3.5**, whose documented Java compatibility does not include Java 25 or 27.
- Recommendation: Consider moving to **Java 25**, the current **LTS (Long-Term Support)**, as part of a coordinated **Spring Boot** upgrade to a release that officially supports it. The application code does not appear to require Java 21 specifically, but changing only the Java version would leave the project outside the current Spring Boot release's supported range. Verify the backend tests on Java 25. Do not target Java 27 as the production baseline unless there is a specific need, since it is a non-LTS release.

## UX

- Filters and pagination state should be synced with url params for easy user access to a specific state.
  Ie: `http://localhost:5173/balance?page=2&filter=sales`
