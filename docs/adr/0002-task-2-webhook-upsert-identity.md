# ADR 0002: Webhook upsert identity and behavior

- Status: Accepted
- Date: 2026-12-06

## Context

The webhook upsert previously looked up a transaction by `sourceId` alone. The Task 2 challenge clue says source IDs are scoped by originating system and transaction type. When an ORDER and a PAYOUT shared an ID, the PAYOUT event could overwrite the ORDER, corrupting the transaction's type and other event data.

The repository currently uses an in-memory H2 database and recreates its schema. The webhook request has a supplier ID and transaction type, but source IDs are not validated as required. The source ID column is nullable. There is no application-level error response convention or event timestamp/version for resolving stale updates.

The reproduced behavior and example requests are documented in the [upsert lookup bug report](../bug-reports/upsert-lookup.md).

## Decision

### Transaction identity

- Identify webhook transactions by the global pair `(transactionType, sourceId)`.
- Treat IDs as exact opaque strings. Reject missing or whitespace-only IDs; do not trim or case-fold non-blank IDs.
- If an event matches an existing pair but has a different `supplierId`, update the existing transaction's supplier. Keep its transaction ID; it moves from the previous supplier's history to the new supplier's history.
- A webhook with the same identity is a snapshot update: replace all webhook-mapped fields using the event's values and the existing DTO's null/default semantics.

### API behavior

- Reject a missing or blank `sourceId` with HTTP 400 and a standard Problem Details response containing a clear field-level validation error.
- Preserve the existing HTTP 201 response for valid webhook creates and updates.
- Do not add a webhook event version or timestamp in this change.

### Persistence and concurrency

- Make `source_id` non-null in the database.
- Enforce uniqueness for `(transaction_type, source_id)`.
- Concurrent requests with the same identity must both complete successfully and converge to one row. The last write applied determines the stored snapshot. Use the uniqueness rule as the integrity guard and handle an insert race by applying the event to the row created by the competing request, or an equivalent atomic persistence approach.
- Keep this change scoped to the current H2 schema. Persistent-database migrations and cleanup of existing duplicate identity pairs are deferred until a persistent deployment is introduced.

## Consequences

- Reusing a source ID across transaction types no longer overwrites another type's transaction; each type has a distinct row and remains independently visible in transaction history and type-filtered results.
- Same-type retries continue to update an existing transaction rather than creating a duplicate.
- The identity is global across suppliers. If the same transaction type and source ID arrive with a different supplier, the row is reassigned; the previous supplier will no longer see it in their history.
- Requiring source IDs is stricter than the previous request behavior. Null/blank source IDs can no longer create unkeyed transactions, and the database constraint enforces the same invariant.
- Last-applied-wins concurrency does not guarantee that the stored snapshot is the newest event in originating-system time. Without a source timestamp or version, an older event processed later can replace newer values.
- A persistent deployment will need a migration that identifies and resolves duplicate pairs before applying the unique and non-null constraints.

## Testing decisions

Test externally observable webhook behavior at the existing MockMvc integration seam, using the Spring application context and H2:

- Posting an ORDER and then a PAYOUT with the same source ID creates two distinct transactions and leaves the ORDER unchanged.
- Posting another event with the same transaction type and source ID updates the existing transaction rather than adding a row.
- A same-key event with a different supplier keeps the transaction ID, updates the supplier, and changes which supplier's history includes it.
- Missing and whitespace-only source IDs return HTTP 400 with a Problem Details field error.
- Concurrent same-key deliveries both succeed and leave one transaction with the snapshot from the last applied write.
- Valid creates and updates retain the existing HTTP 201 response.

These tests build on the existing webhook integration tests for creation and same-identity updates. Assertions should cover persisted behavior and HTTP responses rather than repository method names or implementation mechanics.
