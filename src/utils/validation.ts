/**
 * Input Validation Utilities
 * Addresses: SEC-007 (Slippage Validation)
 */

export const MAX_SLIPPAGE_BPS = 500; // 5% maximum slippage

/**
 * Validate slippage is within acceptable bounds
 * @throws Error if slippage is invalid
 */
export function validateSlippage(slippageBps: number): void {
  if (typeof slippageBps !== 'number' || isNaN(slippageBps)) {
    throw new Error('Slippage must be a valid number');
  }

  if (slippageBps < 0) {
    throw new Error('Slippage cannot be negative');
  }

  if (slippageBps > MAX_SLIPPAGE_BPS) {
    throw new Error(
      `Slippage ${slippageBps}bps exceeds maximum allowed ${MAX_SLIPPAGE_BPS}bps (${MAX_SLIPPAGE_BPS / 100}%)`
    );
  }
}

/**
 * Validate a Solana public key format
 * @returns true if valid, false otherwise
 */
export function isValidPublicKey(pubkey: string): boolean {
  if (!pubkey || typeof pubkey !== 'string') {
    return false;
  }

  // Base58 character set
  const base58Regex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
  return base58Regex.test(pubkey);
}

/**
 * Validate URL format
 * @returns true if valid URL
 */
export function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:', 'wss:', 'ws:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Validate positive number
 */
export function isPositiveNumber(value: number): boolean {
  return typeof value === 'number' && !isNaN(value) && value > 0;
}

/**
 * Validate non-negative number
 */
export function isNonNegativeNumber(value: number): boolean {
  return typeof value === 'number' && !isNaN(value) && value >= 0;
}
