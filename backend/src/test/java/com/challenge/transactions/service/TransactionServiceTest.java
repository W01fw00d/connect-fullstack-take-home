package com.challenge.transactions.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;

import com.challenge.transactions.domain.Transaction;
import com.challenge.transactions.domain.TransactionStatus;
import com.challenge.transactions.domain.TransactionType;
import com.challenge.transactions.dto.WebhookEventDto;
import com.challenge.transactions.repository.TransactionRepository;

@ExtendWith(MockitoExtension.class)
class TransactionServiceTest {

    @Mock
    private TransactionRepository repository;

    @InjectMocks
    private TransactionService transactionService;

    @Test
    @DisplayName("returns filtered totals without querying content when page offset exceeds integer range")
    void returnsFilteredTotalsForOffsetBeyondIntegerRange() {
        LocalDate fromDate = LocalDate.parse("2026-01-01");
        LocalDate toDate = LocalDate.parse("2026-01-31");
        when(repository.countTransactions(
                1001L, TransactionType.ORDER, TransactionStatus.COMPLETED, fromDate, toDate))
                .thenReturn(11L);

        var response = transactionService.listTransactions(
                1001L, TransactionType.ORDER, TransactionStatus.COMPLETED, fromDate, toDate, 214748365);

        assertThat(response.transactions()).isEmpty();
        assertThat(response.page()).isEqualTo(214748365);
        assertThat(response.size()).isEqualTo(10);
        assertThat(response.totalElements()).isEqualTo(11);
        assertThat(response.totalPages()).isEqualTo(2);
        verify(repository, never()).findTransactions(
                any(), any(), any(), any(), any(), any(Pageable.class));
        verify(repository, never()).findDailyBalanceAggregates(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("recovers a concurrent insert race by updating the winning transaction")
    void recoversConcurrentInsertRace() {
        WebhookEventDto event = new WebhookEventDto(
                "ORDER",
                1001L,
                "racing-source-id",
                null,
                null,
                "Latest snapshot",
                "COMPLETED",
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                false,
                false);
        Transaction concurrentlyCreated = new Transaction();
        concurrentlyCreated.setId("concurrent-transaction-id");
        concurrentlyCreated.setTransactionType(TransactionType.ORDER);
        concurrentlyCreated.setSupplierId(1001L);
        concurrentlyCreated.setSourceId("racing-source-id");
        concurrentlyCreated.setStatus(TransactionStatus.PAID);

        when(repository.findByTransactionTypeAndSourceId(TransactionType.ORDER, "racing-source-id"))
                .thenReturn(Optional.empty(), Optional.of(concurrentlyCreated));
        when(repository.saveAndFlush(any(Transaction.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate identity"))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Transaction result = transactionService.upsertFromWebhook(event);

        assertThat(result.getId()).isEqualTo("concurrent-transaction-id");
        assertThat(result.getDescription()).isEqualTo("Latest snapshot");
        assertThat(result.getStatus()).isEqualTo(TransactionStatus.COMPLETED);
        verify(repository, times(2)).saveAndFlush(any(Transaction.class));
    }
}
