package com.challenge.transactions.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.AdditionalAnswers;
import org.mockito.stubbing.Answer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;

import com.challenge.transactions.domain.Transaction;
import com.challenge.transactions.domain.TransactionStatus;
import com.challenge.transactions.domain.TransactionType;
import com.challenge.transactions.repository.TransactionRepository;

@SpringBootTest
@ActiveProfiles("test")
@Import(TransactionServiceSnapshotIntegrationTest.SnapshotTestConfiguration.class)
class TransactionServiceSnapshotIntegrationTest {

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private TransactionService transactionService;

    @Autowired
    private PageQueryHook pageQueryHook;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @BeforeEach
    void clearTransactions() {
        transactionRepository.deleteAll();
    }

    @AfterEach
    void stopExecutor() throws InterruptedException {
        executor.shutdownNow();
        executor.awaitTermination(5, TimeUnit.SECONDS);
    }

    @Test
    @DisplayName("uses one committed snapshot for the page and daily balance reads")
    void usesOneSnapshotWhenInsertCommitsBetweenReads() throws Exception {
        LocalDate fulfilmentDate = LocalDate.parse("2026-09-10");
        transactionRepository.saveAndFlush(transaction(
                "before-read", fulfilmentDate, new BigDecimal("1.00")));

        pageQueryHook.runAfterNextPageQuery(() -> {
            Future<?> concurrentInsert = executor.submit(() -> transactionRepository.saveAndFlush(
                    transaction("concurrent-insert", fulfilmentDate, new BigDecimal("10.00"))));
            try {
                concurrentInsert.get(5, TimeUnit.SECONDS);
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("Concurrent insert was interrupted", exception);
            } catch (ExecutionException | TimeoutException exception) {
                throw new IllegalStateException("Concurrent insert did not complete", exception);
            }
        });

        var response = transactionService.listTransactions(1001L, null, null, null, null, 0);

        assertThat(response.totalElements()).isEqualTo(1);
        assertThat(response.transactions()).hasSize(1);
        assertThat(response.transactions().get(0).dailyClosingBalance())
                .isEqualByComparingTo("1.00");
    }

    private Transaction transaction(String id, LocalDate fulfilmentDate, BigDecimal netAmount) {
        Transaction transaction = new Transaction();
        transaction.setId(id);
        transaction.setTransactionType(TransactionType.ORDER);
        transaction.setSupplierId(1001L);
        transaction.setSourceId(id);
        transaction.setStatus(TransactionStatus.COMPLETED);
        transaction.setFulfilmentDate(fulfilmentDate);
        transaction.setNetAmount(netAmount);
        return transaction;
    }

    @TestConfiguration
    static class SnapshotTestConfiguration {

        @Bean
        PageQueryHook pageQueryHook() {
            return new PageQueryHook();
        }

        @Bean
        @Primary
        TransactionRepository interleavingTransactionRepository(
                @Qualifier("transactionRepository") TransactionRepository delegate,
                PageQueryHook pageQueryHook) {
            Answer<Object> delegateAnswer = AdditionalAnswers.delegatesTo(delegate);
            return mock(TransactionRepository.class, invocation -> {
                Object result = delegateAnswer.answer(invocation);
                if (invocation.getMethod().getName().equals("findTransactions")) {
                    pageQueryHook.afterPageQuery();
                }
                return result;
            });
        }
    }

    static class PageQueryHook {
        private final AtomicReference<Runnable> action = new AtomicReference<>();

        void runAfterNextPageQuery(Runnable callback) {
            if (!action.compareAndSet(null, callback)) {
                throw new IllegalStateException("A page-query callback is already registered");
            }
        }

        void afterPageQuery() {
            Runnable callback = action.getAndSet(null);
            if (callback != null) {
                callback.run();
            }
        }
    }
}
