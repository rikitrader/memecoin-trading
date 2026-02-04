/**
 * Rate Limiter Utility
 * Addresses: SEC-005 (No Rate Limiting on API Calls)
 */

import { logger } from './logger';

export interface RateLimiterConfig {
  /** Maximum requests allowed in the time window */
  maxRequests: number;
  /** Time window in milliseconds */
  windowMs: number;
  /** Name for logging purposes */
  name?: string;
}

/**
 * Simple sliding window rate limiter
 */
export class RateLimiter {
  private requests: number[] = [];
  private config: RateLimiterConfig;

  constructor(config: RateLimiterConfig) {
    this.config = config;
  }

  /**
   * Acquire permission to make a request
   * Blocks until rate limit allows
   */
  async acquire(): Promise<void> {
    const now = Date.now();

    // Remove requests outside the window
    this.requests = this.requests.filter(t => now - t < this.config.windowMs);

    // If at limit, wait
    if (this.requests.length >= this.config.maxRequests) {
      const oldestRequest = this.requests[0];
      const waitTime = this.config.windowMs - (now - oldestRequest) + 10; // +10ms buffer

      if (this.config.name) {
        logger.debug({
          limiter: this.config.name,
          waitMs: waitTime,
          currentRequests: this.requests.length,
        }, 'Rate limit reached, waiting');
      }

      await this.sleep(waitTime);
      return this.acquire(); // Retry after waiting
    }

    this.requests.push(now);
  }

  /**
   * Try to acquire without blocking
   * @returns true if acquired, false if rate limited
   */
  tryAcquire(): boolean {
    const now = Date.now();

    // Remove requests outside the window
    this.requests = this.requests.filter(t => now - t < this.config.windowMs);

    if (this.requests.length >= this.config.maxRequests) {
      return false;
    }

    this.requests.push(now);
    return true;
  }

  /**
   * Get current request count in window
   */
  getCurrentCount(): number {
    const now = Date.now();
    this.requests = this.requests.filter(t => now - t < this.config.windowMs);
    return this.requests.length;
  }

  /**
   * Get remaining requests in current window
   */
  getRemainingRequests(): number {
    return Math.max(0, this.config.maxRequests - this.getCurrentCount());
  }

  /**
   * Reset the rate limiter
   */
  reset(): void {
    this.requests = [];
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Pre-configured rate limiters for common APIs
 */
export const rateLimiters = {
  /**
   * Jupiter API rate limiter
   * Default: 10 requests per second
   */
  jupiter: new RateLimiter({
    name: 'jupiter',
    maxRequests: 10,
    windowMs: 1000,
  }),

  /**
   * Jito Block Engine rate limiter
   * Default: 5 requests per second
   */
  jito: new RateLimiter({
    name: 'jito',
    maxRequests: 5,
    windowMs: 1000,
  }),

  /**
   * Solana RPC rate limiter
   * Default: 40 requests per second (public RPC limit)
   */
  solanaRpc: new RateLimiter({
    name: 'solana-rpc',
    maxRequests: 40,
    windowMs: 1000,
  }),

  /**
   * Alert service rate limiter
   * Default: 1 request per second (avoid spam)
   */
  alerts: new RateLimiter({
    name: 'alerts',
    maxRequests: 1,
    windowMs: 1000,
  }),
};
