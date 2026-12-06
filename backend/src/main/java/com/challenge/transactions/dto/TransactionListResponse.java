package com.challenge.transactions.dto;

import java.util.List;

public record TransactionListResponse(
        List<TransactionEntryDto> transactions,
        int number,
        int size,
        long totalElements,
        int totalPages,
        boolean first,
        boolean last
) {}
