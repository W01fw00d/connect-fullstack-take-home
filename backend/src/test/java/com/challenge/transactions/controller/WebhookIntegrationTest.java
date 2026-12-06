package com.challenge.transactions.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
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
}
