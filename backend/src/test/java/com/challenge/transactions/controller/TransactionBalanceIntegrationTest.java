package com.challenge.transactions.controller;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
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
class TransactionBalanceIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TransactionRepository transactionRepository;

    @Test
    @DisplayName("uses the complete filtered date totals for transactions split across pages")
    void sharesDailyClosingBalanceAcrossPages() throws Exception {
        transactionRepository.save(transaction(
                "previous-day", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-07-01"), new BigDecimal("2.00")));
        for (int index = 1; index <= 11; index++) {
            transactionRepository.save(transaction(
                    "split-" + String.format("%02d", index),
                    1001L,
                    TransactionType.ORDER,
                    TransactionStatus.COMPLETED,
                    LocalDate.parse("2026-07-02"),
                    BigDecimal.ONE));
        }

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("page", "0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions.length()").value(10))
                .andExpect(jsonPath("$.transactions[0].dailyClosingBalance").value(13.00))
                .andExpect(jsonPath("$.transactions[9].dailyClosingBalance").value(13.00));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("page", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[0].dailyClosingBalance").value(13.00));
    }

    @Test
    @DisplayName("calculates filtered balances from zero")
    void calculatesFilteredBalancesFromZero() throws Exception {
        transactionRepository.save(transaction(
                "before-range", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-08-01"), new BigDecimal("100.00")));
        transactionRepository.save(transaction(
                "start-order", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-08-02"), new BigDecimal("10.00")));
        transactionRepository.save(transaction(
                "failed-payout", 1001L, TransactionType.PAYOUT, TransactionStatus.FAILED,
                LocalDate.parse("2026-08-02"), new BigDecimal("30.00")));
        transactionRepository.save(transaction(
                "paid-payout", 1001L, TransactionType.PAYOUT, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-08-02"), new BigDecimal("3.00")));
        transactionRepository.save(transaction(
                "payin", 1001L, TransactionType.PAYIN, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-08-02"), new BigDecimal("4.00")));
        transactionRepository.save(transaction(
                "null-net-amount", 1001L, TransactionType.OTHER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-08-02"), null));
        transactionRepository.save(transaction(
                "failed-order", 1001L, TransactionType.ORDER, TransactionStatus.FAILED,
                LocalDate.parse("2026-08-02"), new BigDecimal("7.00")));
        transactionRepository.save(transaction(
                "next-day-order", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-08-03"), new BigDecimal("5.00")));
        transactionRepository.save(transaction(
                "other-supplier", 2002L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-08-02"), new BigDecimal("50.00")));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("fromDate", "2026-08-02")
                        .param("toDate", "2026-08-03"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[?(@.id == 'start-order')].dailyClosingBalance")
                        .value(hasItem(10.00)))
                .andExpect(jsonPath("$.transactions[?(@.id == 'next-day-order')].dailyClosingBalance")
                        .value(hasItem(15.00)));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("fromDate", "2026-08-02")
                        .param("toDate", "2026-08-03")
                        .param("status", "COMPLETED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[?(@.id == 'start-order')].dailyClosingBalance")
                        .value(hasItem(3.00)))
                .andExpect(jsonPath("$.transactions[?(@.id == 'next-day-order')].dailyClosingBalance")
                        .value(hasItem(8.00)));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("fromDate", "2026-08-02")
                        .param("toDate", "2026-08-03")
                        .param("type", "ORDER")
                        .param("status", "COMPLETED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[?(@.id == 'start-order')].dailyClosingBalance")
                        .value(hasItem(10.00)))
                .andExpect(jsonPath("$.transactions[?(@.id == 'next-day-order')].dailyClosingBalance")
                        .value(hasItem(15.00)));
    }

    private Transaction transaction(
            String id,
            Long supplierId,
            TransactionType type,
            TransactionStatus status,
            LocalDate fulfilmentDate,
            BigDecimal netAmount) {
        Transaction transaction = new Transaction();
        transaction.setId(id);
        transaction.setTransactionType(type);
        transaction.setSupplierId(supplierId);
        transaction.setSourceId(id);
        transaction.setStatus(status);
        transaction.setFulfilmentDate(fulfilmentDate);
        transaction.setNetAmount(netAmount);
        return transaction;
    }
}
