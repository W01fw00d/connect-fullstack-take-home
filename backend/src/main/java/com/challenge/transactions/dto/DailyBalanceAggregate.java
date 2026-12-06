package com.challenge.transactions.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DailyBalanceAggregate(LocalDate fulfilmentDate, BigDecimal netImpact) {}
