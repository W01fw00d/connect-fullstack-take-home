# Webhook upsert overwrites transactions with reused source IDs

## Summary

The webhook upsert can overwrite one transaction with another when both have the same `sourceId` but different transaction types. The Task 2 clue states that source IDs are scoped by originating system and transaction type. In the reproduced case, posting a PAYOUT with an ORDER's source ID changed the existing ORDER into a PAYOUT instead of preserving both transactions.

## Reproduce with requests

To reproduce against the version with the original lookup, start the backend with `cd backend; .\mvnw.cmd spring-boot:run`. Use a source ID not already present in the database. The example uses `upsert-lookup-repro-2026-12-06`; change it if the database already contains that ID.

Post an ORDER:

```bash
curl -i -X POST http://localhost:8080/api/webhooks/transactions \
  -H 'Content-Type: application/json' \
  -d '{
    "transactionType": "ORDER",
    "supplierId": 1001,
    "sourceId": "upsert-lookup-repro-2026-12-06",
    "referenceId": "order-lookup-repro",
    "reference": "ORD-LOOKUP-REPRO",
    "description": "Order from the order system",
    "status": "COMPLETED",
    "currency": "EUR",
    "amount": 42.00,
    "netAmount": 35.70,
    "feeAmount": 6.30,
    "taxAmount": 0.00,
    "paymentMethod": "CARD",
    "fulfilmentDate": "2026-12-06",
    "payAtVenue": false,
    "newCustomer": true
  }'
```

Post a PAYOUT using the same source ID:

```bash
curl -i -X POST http://localhost:8080/api/webhooks/transactions \
  -H 'Content-Type: application/json' \
  -d '{
    "transactionType": "PAYOUT",
    "supplierId": 1001,
    "sourceId": "upsert-lookup-repro-2026-12-06",
    "referenceId": "payout-lookup-repro",
    "reference": "PAY-LOOKUP-REPRO",
    "description": "Payout from the remittance system",
    "status": "PAID",
    "currency": "EUR",
    "amount": 42.00,
    "netAmount": 42.00,
    "feeAmount": 0.00,
    "taxAmount": 0.00,
    "paymentMethod": "BANK_TRANSFER",
    "fulfilmentDate": "2026-12-06",
    "payAtVenue": false,
    "newCustomer": false
  }'
```

With the buggy lookup, both requests return `201 Created`, but the second request updates the ORDER row. Check the result with:

```bash
curl 'http://localhost:8080/api/suppliers/1001/transactions?type=ORDER'
curl 'http://localhost:8080/api/suppliers/1001/transactions?type=PAYOUT'
```

With the buggy lookup, the ORDER is missing and only the PAYOUT exists. The original ORDER's type and webhook-mapped values have been replaced.

## Root cause

At the time of reproduction, the upsert lookup used `sourceId` alone, although the webhook event also includes `transactionType`. A matching ID from another transaction type therefore selected and overwrote the wrong row.

The proposed behavior and its trade-offs are recorded in [ADR 0002](../adr/0002-task-2-webhook-upsert-identity.md).
