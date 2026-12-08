package com.challenge.transactions.controller;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
class TransactionListingIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TransactionRepository transactionRepository;

    @Test
    @DisplayName("returns the first ten transactions with pagination metadata")
    void returnsFirstPageWithPaginationMetadata() throws Exception {
        for (int index = 1; index <= 12; index++) {
            transactionRepository.save(transaction(
                    "page-" + index,
                    1001L,
                    TransactionType.ORDER,
                    TransactionStatus.COMPLETED,
                    LocalDate.parse("2026-03-" + String.format("%02d", index))));
        }

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions.length()").value(10))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(10))
                .andExpect(jsonPath("$.totalElements").value(12))
                .andExpect(jsonPath("$.totalPages").value(2));
    }

    @Test
    @DisplayName("returns second and out-of-range pages with correct metadata")
    void returnsSecondAndOutOfRangePages() throws Exception {
        for (int index = 1; index <= 12; index++) {
            transactionRepository.save(transaction(
                    "page-" + index,
                    1001L,
                    TransactionType.ORDER,
                    TransactionStatus.COMPLETED,
                    LocalDate.parse("2026-04-" + String.format("%02d", index))));
        }

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("page", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions.length()").value(2))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(10))
                .andExpect(jsonPath("$.totalElements").value(12))
                .andExpect(jsonPath("$.totalPages").value(2));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("page", "99"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions.length()").value(0))
                .andExpect(jsonPath("$.page").value(99))
                .andExpect(jsonPath("$.size").value(10))
                .andExpect(jsonPath("$.totalElements").value(12))
                .andExpect(jsonPath("$.totalPages").value(2));
    }

    @Test
    @DisplayName("returns filtered totals for pages beyond the supported database offset")
    void returnsFilteredTotalsForOffsetBeyondIntegerRange() throws Exception {
        transactionRepository.save(transaction(
                "matching-large-page", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-04-12")));
        transactionRepository.save(transaction(
                "non-matching-large-page", 1001L, TransactionType.PAYOUT, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-04-12")));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("page", "214748365")
                        .param("type", "ORDER")
                        .param("status", "COMPLETED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions.length()").value(0))
                .andExpect(jsonPath("$.page").value(214748365))
                .andExpect(jsonPath("$.size").value(10))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.totalPages").value(1));
    }

    @Test
    @DisplayName("rejects a negative page")
    void rejectsNegativePage() throws Exception {
        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("page", "-1"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("composes pagination with supplier type status and inclusive date filters")
    void combinesPaginationWithFilters() throws Exception {
        for (int index = 1; index <= 12; index++) {
            transactionRepository.save(transaction(
                    "matching-" + index,
                    1001L,
                    TransactionType.ORDER,
                    index % 2 == 0 ? TransactionStatus.COMPLETED : TransactionStatus.FAILED,
                    LocalDate.parse("2026-05-" + String.format("%02d", index))));
        }
        transactionRepository.save(transaction(
                "wrong-supplier",
                2002L,
                TransactionType.ORDER,
                TransactionStatus.COMPLETED,
                LocalDate.parse("2026-05-12")));
        transactionRepository.save(transaction(
                "wrong-type",
                1001L,
                TransactionType.PAYOUT,
                TransactionStatus.COMPLETED,
                LocalDate.parse("2026-05-12")));
        transactionRepository.save(transaction(
                "wrong-status",
                1001L,
                TransactionType.ORDER,
                TransactionStatus.FAILED,
                LocalDate.parse("2026-05-12")));
        transactionRepository.save(transaction(
                "outside-range",
                1001L,
                TransactionType.ORDER,
                TransactionStatus.COMPLETED,
                LocalDate.parse("2026-05-20")));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("page", "0")
                        .param("type", "ORDER")
                        .param("status", "COMPLETED")
                        .param("fromDate", "2026-05-02")
                        .param("toDate", "2026-05-12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions.length()").value(6))
                .andExpect(jsonPath("$.totalElements").value(6))
                .andExpect(jsonPath("$.totalPages").value(1));
    }

    @Test
    @DisplayName("preserves descending fulfilment date and descending ID order across page boundaries")
    void preservesOrderingAcrossPageBoundaries() throws Exception {
        for (int index = 1; index <= 12; index++) {
            transactionRepository.save(transaction(
                    "order-" + index,
                    1001L,
                    TransactionType.ORDER,
                    TransactionStatus.COMPLETED,
                    LocalDate.parse("2026-06-" + String.format("%02d", index))));
        }

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("page", "0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[0].id").value("order-12"))
                .andExpect(jsonPath("$.transactions[9].id").value("order-3"));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("page", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[0].id").value("order-2"))
                .andExpect(jsonPath("$.transactions[1].id").value("order-1"));
    }

    @Test
    @DisplayName("lists only the requested supplier's transactions with ISO fulfilment dates")
    void listsOnlyRequestedSupplierTransactionsWithIsoFulfilmentDates() throws Exception {
        transactionRepository.save(transaction(
                "supplier-one", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-03-10")));
        transactionRepository.save(transaction(
                "supplier-two", 2002L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-03-11")));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[*].id").value(contains("supplier-one")))
                .andExpect(jsonPath("$.transactions[0].fulfilmentDate").value("2026-03-10"));
    }

    @Test
    @DisplayName("applies type and status filters independently and together")
    void filtersIndependentlyAndCombinesTypeAndStatusFilters() throws Exception {
        transactionRepository.save(transaction(
                "order-completed", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-01-01")));
        transactionRepository.save(transaction(
                "order-failed", 1001L, TransactionType.ORDER, TransactionStatus.FAILED,
                LocalDate.parse("2026-01-02")));
        transactionRepository.save(transaction(
                "payout-completed", 1001L, TransactionType.PAYOUT, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-01-03")));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001).param("type", "ORDER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[*].id")
                        .value(containsInAnyOrder("order-completed", "order-failed")));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001).param("status", "COMPLETED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[*].id")
                        .value(containsInAnyOrder("order-completed", "payout-completed")));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("type", "ORDER")
                        .param("status", "COMPLETED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[*].id").value(contains("order-completed")));
    }

    @Test
    @DisplayName("includes transactions on both fulfilment date boundaries")
    void includesTransactionsOnBothFulfilmentDateBoundaries() throws Exception {
        transactionRepository.save(transaction(
                "before-range", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-02-01")));
        transactionRepository.save(transaction(
                "start-boundary", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-02-02")));
        transactionRepository.save(transaction(
                "inside-range", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-02-03")));
        transactionRepository.save(transaction(
                "end-boundary", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-02-04")));
        transactionRepository.save(transaction(
                "after-range", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-02-05")));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001)
                        .param("fromDate", "2026-02-02")
                        .param("toDate", "2026-02-04"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[*].id")
                        .value(containsInAnyOrder("start-boundary", "inside-range", "end-boundary")));
    }

    @Test
    @DisplayName("orders by fulfilment date descending, then ID descending")
    void ordersByFulfilmentDateDescendingThenIdDescending() throws Exception {
        transactionRepository.save(transaction(
                "earlier", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-02-28")));
        transactionRepository.save(transaction(
                "tie-a", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-03-01")));
        transactionRepository.save(transaction(
                "tie-z", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-03-01")));
        transactionRepository.save(transaction(
                "later", 1001L, TransactionType.ORDER, TransactionStatus.COMPLETED,
                LocalDate.parse("2026-03-02")));

        mockMvc.perform(get("/api/suppliers/{supplierId}/transactions", 1001))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactions[*].id")
                        .value(contains("later", "tie-z", "tie-a", "earlier")));
    }

    private Transaction transaction(
            String id,
            Long supplierId,
            TransactionType type,
            TransactionStatus status,
            LocalDate fulfilmentDate) {
        Transaction transaction = new Transaction();
        transaction.setId(id);
        transaction.setTransactionType(type);
        transaction.setSupplierId(supplierId);
        transaction.setSourceId(id);
        transaction.setStatus(status);
        transaction.setFulfilmentDate(fulfilmentDate);
        return transaction;
    }

}
