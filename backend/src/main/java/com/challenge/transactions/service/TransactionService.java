package com.challenge.transactions.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.challenge.transactions.domain.Transaction;
import com.challenge.transactions.domain.TransactionStatus;
import com.challenge.transactions.domain.TransactionType;
import com.challenge.transactions.dto.DailyBalanceAggregate;
import com.challenge.transactions.dto.TransactionEntryDto;
import com.challenge.transactions.dto.TransactionListResponse;
import com.challenge.transactions.dto.WebhookEventDto;
import com.challenge.transactions.repository.TransactionRepository;

@Service
public class TransactionService {

    private static final int PAGE_SIZE = 10;

    private final TransactionRepository repository;

    public TransactionService(TransactionRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true, isolation = Isolation.SERIALIZABLE)
    public TransactionListResponse listTransactions(
            Long supplierId,
            TransactionType type,
            TransactionStatus status,
            LocalDate fromDate,
            LocalDate toDate,
            int page) {
        Pageable pageable = PageRequest.of(page, PAGE_SIZE);
        if (pageable.getOffset() > Integer.MAX_VALUE) {
            Page<Transaction> emptyPage = new PageImpl<>(
                    List.of(),
                    pageable,
                    repository.countTransactions(supplierId, type, status, fromDate, toDate));
            return new TransactionListResponse(
                    List.of(),
                    emptyPage.getNumber(),
                    emptyPage.getSize(),
                    emptyPage.getTotalElements(),
                    emptyPage.getTotalPages());
        }

        Page<Transaction> result = repository.findTransactions(
                supplierId, type, status, fromDate, toDate, pageable);
        Map<LocalDate, BigDecimal> closingBalances = new HashMap<>();
        BigDecimal runningBalance = BigDecimal.ZERO;
        for (DailyBalanceAggregate aggregate : repository.findDailyBalanceAggregates(
                supplierId, type, status, fromDate, toDate)) {
            runningBalance = runningBalance.add(aggregate.netImpact());
            closingBalances.put(aggregate.fulfilmentDate(), runningBalance);
        }

        List<TransactionEntryDto> dtos = result.getContent().stream()
                .map(transaction -> TransactionEntryDto.from(
                        transaction,
                        closingBalances.get(transaction.getFulfilmentDate())))
                .toList();

        return new TransactionListResponse(
                dtos,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages());
    }

    public Transaction upsertFromWebhook(WebhookEventDto event) {
        TransactionType type = TransactionType.valueOf(event.transactionType());
        Optional<Transaction> existing = repository.findByTransactionTypeAndSourceId(type, event.sourceId());
        Transaction transaction = existing.orElseGet(Transaction::new);
        applyWebhookSnapshot(transaction, event, type);

        try {
            return repository.saveAndFlush(transaction);
        } catch (DataIntegrityViolationException exception) {
            if (existing.isPresent()) {
                throw exception;
            }

            Transaction concurrentlyCreated = repository
                    .findByTransactionTypeAndSourceId(type, event.sourceId())
                    .orElseThrow(() -> exception);
            applyWebhookSnapshot(concurrentlyCreated, event, type);
            return repository.saveAndFlush(concurrentlyCreated);
        }
    }

    private void applyWebhookSnapshot(Transaction transaction, WebhookEventDto event, TransactionType type) {
        transaction.setTransactionType(type);
        transaction.setSupplierId(event.supplierId());
        transaction.setSourceId(event.sourceId());
        transaction.setReferenceId(event.referenceId());
        transaction.setReference(event.reference());
        transaction.setDescription(event.description());
        transaction.setStatus(TransactionStatus.valueOf(event.status()));
        transaction.setCurrency(event.currency());
        transaction.setAmount(event.amount());
        transaction.setNetAmount(event.netAmount());
        transaction.setFeeAmount(event.feeAmount());
        transaction.setTaxAmount(event.taxAmount());
        transaction.setPaymentMethod(event.paymentMethod());
        transaction.setFulfilmentDate(event.fulfilmentDate() != null ? LocalDate.parse(event.fulfilmentDate()) : null);
        transaction.setPayAtVenue(event.payAtVenue());
        transaction.setNewCustomer(event.newCustomer());
    }
}
