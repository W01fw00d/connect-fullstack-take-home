# Balance calculation

The balance is calculated from each transaction's `netAmount`, grouped by fulfilment date. The transaction impact rules are:

| Transaction     | Impact on balance |
| --------------- | ----------------: |
| Failed payout   |               `0` |
| Payout or payin |      `-netAmount` |
| Any other type  |      `+netAmount` |

For each date, the impacts are summed. The closing balance for that date is the previous date's closing balance plus that date's total, accumulated from oldest to newest. Transactions on the same date share the same daily closing balance.

- The backend runs the per-date sum in [`findDailyBalanceAggregates`](../backend/src/main/java/com/challenge/transactions/repository/TransactionRepository.java#L75), then accumulates the returned daily totals in the service. It aggregates all transactions matching the supplier and any supplied type, status, and date filters—not only the 10 transactions on the current page. Because the same filters apply to the aggregate, a filtered balance reflects only the matching transactions. In particular, a `fromDate` filter does not include an opening balance from earlier dates.

- The earlier frontend calculation (components/BalanceOverview/balanceUtils.balanceImpact) used the same sign rules and daily accumulation. The backend uses `BigDecimal` for the calculation and treats a null `netAmount` as zero with `COALESCE`; the frontend accumulated JavaScript numbers.

- Both implementations subtract **PAYIN** amounts, though the [seed data](../backend/src/main/resources/data.sql) does not include a PAYIN example to verify that business rule.
