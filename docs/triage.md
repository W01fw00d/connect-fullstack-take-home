# Challenge Triage

This file defines the order in which the tasks in [README.md](../README.md) should be completed.

## Priorities

1. **[Task 3: Tests (frontend and backend)](../README.md#task-3--tests)**
   - Add tests for the existing functionality first.
   - This provides a baseline for detecting regressions in later changes.
   - This also enables a Test-Driven Development (TDD) approach for next tasks.
   - Use the tests to document important behavior and critical edge cases.

2. **[Task 2: Bug fix (backend)](../README.md#task-2--find-and-fix-the-bug)**
   - Identify and fix the logical bug in the webhook upsert process.
   - Treat it as a high-priority issue because it may affect users in a real-world scenario.
   - Add tests that reproduce the bug and verify the fix.

3. **[Task 1: Pagination feature (frontend and backend)](../README.md#task-1--paginated-transaction-loading)**
   - Add pagination only after the baseline tests (Task 3) and bug fix (Task 2) are complete.
   - Implement and test the backend response and request behavior.
   - Implement and test the frontend controls and loading states.

4. **[Task 4: UX and accessibility improvements (frontend)](../README.md#task-4--ux--accessibility-audit)**
   - Audit the frontend for UX and accessibility issues.
   - The initial audit may run in parallel with Task 1.
   - Fix the issues found, including issues exposed by the pagination changes (Task 1).
