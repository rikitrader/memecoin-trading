/**
 * Transaction Limits Utility
 * Addresses: SEC-008 (Transaction Amount Limits)
 */

import Decimal from 'decimal.js';
import { logger } from './logger';

export interface TransactionLimits {
  /** Maximum amount per single transaction (in SOL) */
  maxPerTransaction: Decimal;
  /** Maximum total amount per day (in SOL) */
  maxDailyTotal: Decimal;
}

/**
 * Transaction limiter to prevent excessive trading
 * Tracks per-transaction and daily limits
 */
export class TransactionLimiter {
  private dailyTotal: Decimal = new Decimal(0);
  private lastResetDate: string = '';
  private limits: TransactionLimits;
  private transactionCount: number = 0;

  constructor(limits: TransactionLimits) {
    this.limits = limits;
    this.resetIfNewDay();
  }

  /**
   * Check if a transaction amount is within limits
   * @throws Error if limit would be exceeded
   */
  checkLimit(amount: Decimal): void {
    this.resetIfNewDay();

    // Check per-transaction limit
    if (amount.gt(this.limits.maxPerTransaction)) {
      throw new Error(
        `Transaction amount ${amount.toString()} SOL exceeds per-transaction limit of ${this.limits.maxPerTransaction.toString()} SOL`
      );
    }

    // Check if this would exceed daily limit
    const projectedTotal = this.dailyTotal.add(amount);
    if (projectedTotal.gt(this.limits.maxDailyTotal)) {
      throw new Error(
        `Transaction would exceed daily limit. ` +
        `Current: ${this.dailyTotal.toString()} SOL, ` +
        `Requested: ${amount.toString()} SOL, ` +
        `Limit: ${this.limits.maxDailyTotal.toString()} SOL`
      );
    }
  }

  /**
   * Record a completed transaction
   */
  recordTransaction(amount: Decimal): void {
    this.resetIfNewDay();
    this.dailyTotal = this.dailyTotal.add(amount);
    this.transactionCount++;

    logger.info({
      amount: amount.toString(),
      dailyTotal: this.dailyTotal.toString(),
      dailyLimit: this.limits.maxDailyTotal.toString(),
      transactionCount: this.transactionCount,
    }, 'Transaction recorded');
  }

  /**
   * Get current daily total
   */
  getDailyTotal(): Decimal {
    this.resetIfNewDay();
    return this.dailyTotal;
  }

  /**
   * Get remaining daily allowance
   */
  getRemainingAllowance(): Decimal {
    this.resetIfNewDay();
    return this.limits.maxDailyTotal.sub(this.dailyTotal);
  }

  /**
   * Get transaction count for today
   */
  getTransactionCount(): number {
    this.resetIfNewDay();
    return this.transactionCount;
  }

  /**
   * Reset daily totals if it's a new day
   */
  private resetIfNewDay(): void {
    const today = new Date().toISOString().split('T')[0];

    if (today !== this.lastResetDate) {
      if (this.lastResetDate) {
        logger.info({
          previousDate: this.lastResetDate,
          previousTotal: this.dailyTotal.toString(),
          previousCount: this.transactionCount,
        }, 'Daily limits reset');
      }

      this.dailyTotal = new Decimal(0);
      this.transactionCount = 0;
      this.lastResetDate = today;
    }
  }
}

/**
 * Create a transaction limiter from environment config
 */
export function createLimiterFromConfig(): TransactionLimiter {
  const maxPerTx = parseFloat(process.env.MAX_TX_AMOUNT_SOL || '10');
  const maxDaily = parseFloat(process.env.MAX_DAILY_AMOUNT_SOL || '100');

  return new TransactionLimiter({
    maxPerTransaction: new Decimal(maxPerTx),
    maxDailyTotal: new Decimal(maxDaily),
  });
}
