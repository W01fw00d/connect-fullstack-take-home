package com.challenge.transactions.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.challenge.transactions.domain.Transaction;
import com.challenge.transactions.domain.TransactionStatus;
import com.challenge.transactions.domain.TransactionType;
import com.challenge.transactions.repository.TransactionRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class WebhookIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TransactionRepository transactionRepository;

    @Test
    @DisplayName("creates a transaction from a webhook and returns its resource location")
    void createsTransactionFromWebhook() throws Exception {
        mockMvc.perform(post("/api/webhooks/transactions")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "transactionType": "ORDER",
                                  "supplierId": 1001,
                                  "sourceId": "webhook-order-001",
                                  "referenceId": "reference-001",
                                  "reference": "ORDER-001",
                                  "description": "Completed appointment",
                                  "status": "COMPLETED",
                                  "currency": "EUR",
                                  "amount": 42.00,
                                  "netAmount": 35.70,
                                  "feeAmount": 6.30,
                                  "taxAmount": 0.00,
                                  "paymentMethod": "CARD",
                                  "fulfilmentDate": "2026-12-05",
                                  "payAtVenue": false,
                                  "newCustomer": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/suppliers/1001/transactions"))
                .andExpect(content().string(""));

        Transaction transaction = transactionRepository
                .findByTransactionTypeAndSourceId(TransactionType.ORDER, "webhook-order-001")
                .orElseThrow();

        assertThat(transaction.getId()).isNotBlank();
        assertThat(transaction.getTransactionType()).isEqualTo(TransactionType.ORDER);
        assertThat(transaction.getSupplierId()).isEqualTo(1001L);
        assertThat(transaction.getSourceId()).isEqualTo("webhook-order-001");
        assertThat(transaction.getReferenceId()).isEqualTo("reference-001");
        assertThat(transaction.getReference()).isEqualTo("ORDER-001");
        assertThat(transaction.getDescription()).isEqualTo("Completed appointment");
        assertThat(transaction.getStatus()).isEqualTo(TransactionStatus.COMPLETED);
        assertThat(transaction.getCurrency()).isEqualTo("EUR");
        assertThat(transaction.getAmount()).isEqualByComparingTo(new BigDecimal("42.00"));
        assertThat(transaction.getNetAmount()).isEqualByComparingTo(new BigDecimal("35.70"));
        assertThat(transaction.getFeeAmount()).isEqualByComparingTo(new BigDecimal("6.30"));
        assertThat(transaction.getTaxAmount()).isEqualByComparingTo(new BigDecimal("0.00"));
        assertThat(transaction.getPaymentMethod()).isEqualTo("CARD");
        assertThat(transaction.getFulfilmentDate()).isEqualTo(LocalDate.parse("2026-12-05"));
        assertThat(transaction.isPayAtVenue()).isFalse();
        assertThat(transaction.isNewCustomer()).isTrue();
    }

    @Test
    @DisplayName("updates an existing transaction with the same established identity")
    void updatesExistingTransactionInsteadOfCreatingDuplicate() throws Exception {
        Transaction existing = new Transaction();
        existing.setId("existing-order-id");
        existing.setTransactionType(TransactionType.ORDER);
        existing.setSupplierId(1001L);
        existing.setSourceId("webhook-order-002");
        existing.setStatus(TransactionStatus.COMPLETED);
        existing.setAmount(new BigDecimal("10.00"));
        existing.setDescription("Original appointment");
        transactionRepository.saveAndFlush(existing);

        mockMvc.perform(post("/api/webhooks/transactions")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "transactionType": "ORDER",
                                  "supplierId": 1001,
                                  "sourceId": "webhook-order-002",
                                  "referenceId": "reference-002",
                                  "reference": "ORDER-002",
                                  "description": "Updated appointment",
                                  "status": "PAID",
                                  "currency": "EUR",
                                  "amount": 25.00,
                                  "netAmount": 21.25,
                                  "feeAmount": 3.75,
                                  "taxAmount": 0.00,
                                  "paymentMethod": "CARD",
                                  "fulfilmentDate": "2026-12-06",
                                  "payAtVenue": true,
                                  "newCustomer": false
                                }
                                """))
                .andExpect(status().isCreated());

        Transaction updated = transactionRepository
                .findByTransactionTypeAndSourceId(TransactionType.ORDER, "webhook-order-002")
                .orElseThrow();

        assertThat(transactionRepository.findAll()).hasSize(1);
        assertThat(updated.getId()).isEqualTo("existing-order-id");
        assertThat(updated.getDescription()).isEqualTo("Updated appointment");
        assertThat(updated.getStatus()).isEqualTo(TransactionStatus.PAID);
        assertThat(updated.getAmount()).isEqualByComparingTo(new BigDecimal("25.00"));
    }

    @Test
    @DisplayName("keeps transactions with the same source ID separate when their types differ")
    void createsSeparateTransactionsForDifferentTypesWithSameSourceId() throws Exception {
        Transaction existingOrder = new Transaction();
        existingOrder.setId("existing-order-with-shared-source");
        existingOrder.setTransactionType(TransactionType.ORDER);
        existingOrder.setSupplierId(1001L);
        existingOrder.setSourceId("shared-source-id");
        existingOrder.setStatus(TransactionStatus.COMPLETED);
        existingOrder.setAmount(new BigDecimal("42.00"));
        existingOrder.setDescription("Original order");
        transactionRepository.saveAndFlush(existingOrder);

        mockMvc.perform(post("/api/webhooks/transactions")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "transactionType": "PAYOUT",
                                  "supplierId": 1001,
                                  "sourceId": "shared-source-id",
                                  "referenceId": "payout-reference",
                                  "reference": "PAY-001",
                                  "description": "Weekly payout",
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
                                }
                                """))
                .andExpect(status().isCreated());

        assertThat(transactionRepository.findAll())
                .hasSize(2)
                .anySatisfy(transaction -> {
                    assertThat(transaction.getId()).isEqualTo("existing-order-with-shared-source");
                    assertThat(transaction.getTransactionType()).isEqualTo(TransactionType.ORDER);
                    assertThat(transaction.getDescription()).isEqualTo("Original order");
                })
                .anySatisfy(transaction -> {
                    assertThat(transaction.getTransactionType()).isEqualTo(TransactionType.PAYOUT);
                    assertThat(transaction.getSourceId()).isEqualTo("shared-source-id");
                    assertThat(transaction.getDescription()).isEqualTo("Weekly payout");
                });
    }

    @Test
    @DisplayName("matches non-blank source IDs exactly without trimming")
    void treatsSourceIdAsAnExactOpaqueValue() throws Exception {
        mockMvc.perform(post("/api/webhooks/transactions")
                        .contentType(APPLICATION_JSON)
                        .content(webhookPayload("ORDER", 1001L, " opaque-id ", "Spaced ID")))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/webhooks/transactions")
                        .contentType(APPLICATION_JSON)
                        .content(webhookPayload("ORDER", 1001L, "opaque-id", "Unspaced ID")))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/webhooks/transactions")
                        .contentType(APPLICATION_JSON)
                        .content(webhookPayload("ORDER", 1001L, "Opaque-id", "Different case")))
                .andExpect(status().isCreated());

        assertThat(transactionRepository.findAll()).hasSize(3);
        assertThat(transactionRepository
                .findByTransactionTypeAndSourceId(TransactionType.ORDER, " opaque-id "))
                .isPresent();
        assertThat(transactionRepository
                .findByTransactionTypeAndSourceId(TransactionType.ORDER, "opaque-id"))
                .isPresent();
        assertThat(transactionRepository
                .findByTransactionTypeAndSourceId(TransactionType.ORDER, "Opaque-id"))
                .isPresent();
    }

    @ParameterizedTest(name = "rejects sourceId value {0}")
    @NullAndEmptySource
    @ValueSource(strings = {" "})
    @DisplayName("rejects missing and whitespace-only source IDs with Problem Details")
    void rejectsMissingOrBlankSourceId(String sourceId) throws Exception {
        String sourceIdProperty = sourceId == null ? "" : "\"sourceId\":\"" + sourceId + "\",";
        String payload = """
                {
                  "transactionType": "ORDER",
                  "supplierId": 1001,
                  %s
                  "status": "COMPLETED"
                }
                """.formatted(sourceIdProperty);

        mockMvc.perform(post("/api/webhooks/transactions")
                        .contentType(APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors.sourceId").value("must not be blank"));
    }

    @Test
    @DisplayName("requires a source ID for every persisted transaction")
    void rejectsPersistedTransactionWithoutSourceId() {
        Transaction invalid = new Transaction();
        invalid.setTransactionType(TransactionType.ORDER);
        invalid.setSupplierId(1001L);
        invalid.setStatus(TransactionStatus.COMPLETED);

        assertThatThrownBy(() -> transactionRepository.saveAndFlush(invalid))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    @DisplayName("concurrent same-identity webhooks both succeed and leave one transaction")
    void concurrentSameIdentityWebhooksConvergeToOneTransaction() throws Exception {
        String sourceId = "concurrent-" + UUID.randomUUID();
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {
            Future<Integer> firstRequest = executor.submit(() -> sendConcurrentWebhook(
                    ready, start, sourceId, "Concurrent event one"));
            Future<Integer> secondRequest = executor.submit(() -> sendConcurrentWebhook(
                    ready, start, sourceId, "Concurrent event two"));

            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();

            assertThat(firstRequest.get(15, TimeUnit.SECONDS)).isEqualTo(201);
            assertThat(secondRequest.get(15, TimeUnit.SECONDS)).isEqualTo(201);

            List<Transaction> matchingTransactions = transactionRepository.findAll().stream()
                    .filter(transaction -> sourceId.equals(transaction.getSourceId()))
                    .toList();

            assertThat(matchingTransactions).hasSize(1);
            assertThat(matchingTransactions.get(0).getTransactionType()).isEqualTo(TransactionType.ORDER);
            assertThat(matchingTransactions.get(0).getDescription())
                    .isIn("Concurrent event one", "Concurrent event two");
        } finally {
            start.countDown();
            executor.shutdownNow();
            transactionRepository
                    .findByTransactionTypeAndSourceId(TransactionType.ORDER, sourceId)
                    .ifPresent(transactionRepository::delete);
        }
    }

    private int sendConcurrentWebhook(
            CountDownLatch ready,
            CountDownLatch start,
            String sourceId,
            String description) throws Exception {
        ready.countDown();
        if (!start.await(5, TimeUnit.SECONDS)) {
            throw new IllegalStateException("Concurrent webhook requests did not start");
        }

        return mockMvc.perform(post("/api/webhooks/transactions")
                        .contentType(APPLICATION_JSON)
                        .content(webhookPayload("ORDER", 1001L, sourceId, description)))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private static String webhookPayload(
            String transactionType,
            long supplierId,
            String sourceId,
            String description) {
        return """
                {
                  "transactionType": "%s",
                  "supplierId": %d,
                  "sourceId": "%s",
                  "description": "%s",
                  "status": "COMPLETED",
                  "amount": 42.00
                }
                """.formatted(transactionType, supplierId, sourceId, description);
    }
}
