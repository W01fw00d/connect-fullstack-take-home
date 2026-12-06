package com.challenge.transactions.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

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
