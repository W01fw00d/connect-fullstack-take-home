## Proposed improvements and bugfixes

# Performance (React)

- Issue: `TransactionList` component should not rerender on modal open/close
- Fix: Avoid storing state on a common parent component. Use a **React Context** to store the modal state, which would be only accesed by `TransactionDetails` (dialog) and `TransactionCard`. This would also reduce **prop drilling**. A library like **Zustand** or **Redux Toolkit** could also be used, althought it might be overkill to include them just for this reason alone.

---

- Issue: Use of `useMemo`, which depends of fetched data mutating.
- Fix: with **React 19**, **React Compiler** was introduced. It automatically memoizes
  eligible calculations and component work. This could be a motivation for upgrading current project version from **React 18**.

# Testing

- Implement End-to-End tests that cover the core flow of the App. This tests will run real FE, BE and H2 DDBB instances. PlayWright is a good testing library for this job, and it would also allow us to have component tests that human devs could check visually.

- Visual regression tests based on screenshots. They are considered overkill for this project.

# Bugs

- Issue: In `backend/src/main/java/com/challenge/transactions/domain/Transaction.java:119`, `setReferenceType` is not being used by the Upsert.
- Fix: It would be expected to be called in `applyWebhookSnapshot`, so this field can be set or updated.

---

- Issue: `SUPPLIER_ID` should probably be a secret and not hardcoded in the source code, as we are exposing a BE internal ID.
- Fix: It's not a big security risk as it's an ID used to do API calls so it's exposed anyway, but it would be a sensible choice to review the need to expose it, in any case.

# UX improvements

- Filters and pagination state should be synced with url params for easy user access to a specific state.
  Ie: `http://localhost:5173/balance?page=2&filter=sales`
