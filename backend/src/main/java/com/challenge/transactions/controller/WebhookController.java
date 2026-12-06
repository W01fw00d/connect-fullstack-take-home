package com.challenge.transactions.controller;

import java.net.URI;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.challenge.transactions.domain.Transaction;
import com.challenge.transactions.dto.WebhookEventDto;
import com.challenge.transactions.service.TransactionService;

@RestController
@RequestMapping("/api/webhooks/transactions")
public class WebhookController {

    private final TransactionService transactionService;

    public WebhookController(TransactionService transactionService) {
        this.transactionService = transactionService;
    }

    @PostMapping
    public ResponseEntity<?> handleWebhook(@RequestBody WebhookEventDto event) {
        if (event.sourceId() == null || event.sourceId().isBlank()) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.BAD_REQUEST,
                    "Webhook sourceId must not be blank.");
            problem.setProperty("errors", Map.of("sourceId", "must not be blank"));
            return ResponseEntity.badRequest()
                    .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                    .body(problem);
        }

        Transaction transaction = transactionService.upsertFromWebhook(event);
        return ResponseEntity.created(URI.create("/api/suppliers/" + transaction.getSupplierId() + "/transactions")).build();
    }
}
