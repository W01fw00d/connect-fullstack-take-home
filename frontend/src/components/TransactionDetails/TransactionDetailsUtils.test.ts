import { describe, expect, it } from 'vitest';
import {
  formatCommissionPercent,
  formatPaymentMethod,
} from './TransactionDetailsUtils';

describe('formatPaymentMethod', () => {
  it('replaces underscores and capitalizes each payment method word', () => {
    expect(formatPaymentMethod('CREDIT_CARD')).toBe('CREDIT CARD');
    expect(formatPaymentMethod('direct_debit')).toBe('Direct Debit');
  });
});

describe('formatCommissionPercent', () => {
  it('formats whole and fractional commission percentages', () => {
    expect(formatCommissionPercent(2, 50)).toBe('4%');
    expect(formatCommissionPercent(1, 3)).toBe('33.3%');
  });

  it('returns zero percent when the gross amount is zero', () => {
    expect(formatCommissionPercent(5, 0)).toBe('0%');
  });
});
