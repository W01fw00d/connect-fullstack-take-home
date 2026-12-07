package com.challenge.transactions.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.challenge.transactions.domain.Transaction;
import com.challenge.transactions.domain.TransactionStatus;
import com.challenge.transactions.domain.TransactionType;
import com.challenge.transactions.dto.DailyBalanceAggregate;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, String> {

    @Query("""
        SELECT t FROM Transaction t
        WHERE t.supplierId = :supplierId
          AND (:type IS NULL OR t.transactionType = :type)
          AND (:status IS NULL OR t.status = :status)
          AND (:fromDate IS NULL OR t.fulfilmentDate >= :fromDate)
          AND (:toDate IS NULL OR t.fulfilmentDate <= :toDate)
        ORDER BY t.fulfilmentDate DESC, t.id DESC
        """)
    Page<Transaction> findTransactions(
            @Param("supplierId") Long supplierId,
            @Param("type") TransactionType type,
            @Param("status") TransactionStatus status,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable);

    @Query("""
        SELECT COUNT(t) FROM Transaction t
        WHERE t.supplierId = :supplierId
          AND (:type IS NULL OR t.transactionType = :type)
          AND (:status IS NULL OR t.status = :status)
          AND (:fromDate IS NULL OR t.fulfilmentDate >= :fromDate)
          AND (:toDate IS NULL OR t.fulfilmentDate <= :toDate)
        """)
    long countTransactions(
            @Param("supplierId") Long supplierId,
            @Param("type") TransactionType type,
            @Param("status") TransactionStatus status,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate);

    @Query("""
        SELECT new com.challenge.transactions.dto.DailyBalanceAggregate(
            t.fulfilmentDate,
            SUM(CASE
                WHEN t.transactionType = com.challenge.transactions.domain.TransactionType.PAYOUT
                     AND t.status = com.challenge.transactions.domain.TransactionStatus.FAILED
                    THEN 0
                WHEN t.transactionType = com.challenge.transactions.domain.TransactionType.PAYOUT
                     OR t.transactionType = com.challenge.transactions.domain.TransactionType.PAYIN
                    THEN -COALESCE(t.netAmount, 0)
                ELSE COALESCE(t.netAmount, 0)
            END))
        FROM Transaction t
        WHERE t.supplierId = :supplierId
          AND (:type IS NULL OR t.transactionType = :type)
          AND (:status IS NULL OR t.status = :status)
          AND (:fromDate IS NULL OR t.fulfilmentDate >= :fromDate)
          AND (:toDate IS NULL OR t.fulfilmentDate <= :toDate)
        GROUP BY t.fulfilmentDate
        ORDER BY t.fulfilmentDate ASC
        """)
    List<DailyBalanceAggregate> findDailyBalanceAggregates(
            @Param("supplierId") Long supplierId,
            @Param("type") TransactionType type,
            @Param("status") TransactionStatus status,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate);

    Optional<Transaction> findByTransactionTypeAndSourceId(TransactionType transactionType, String sourceId);
}
