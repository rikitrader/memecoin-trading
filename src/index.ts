/**
 * Memecoin Trading Infrastructure
 *
 * Exports all trading modules for programmatic use:
 * - MarketMaker: Two-sided liquidity provision
 * - LPManager: LP position management
 * - SafeguardSystem: Real-time monitoring and protection
 * - JitoClient: MEV protection via Jito bundles
 * - AntiMEVTransactionBuilder: Builder pattern for MEV-protected transactions
 * - JupiterClient: Swap routing via Jupiter aggregator
 * - AlertService: Telegram/Discord notifications
 * - Security utilities: Rate limiting, validation, secure HTTP, keystore
 */

// Core bots
export { MarketMaker } from './market_maker';
export { LPManager } from './lp_manager';
export { SafeguardSystem } from './safeguards';

// MEV protection
export { JitoClient, AntiMEVTransactionBuilder } from './mev_protection/jito';

// Utilities
export { JupiterClient } from './utils/jupiter';
export { AlertService, AlertLevel } from './utils/alerts';
export { logger } from './utils/logger';

// Security utilities
export {
  validateSlippage,
  isValidPublicKey,
  isValidUrl,
  isPositiveNumber,
  isNonNegativeNumber,
  MAX_SLIPPAGE_BPS,
} from './utils/validation';

export {
  RateLimiter,
  rateLimiters,
} from './utils/rate-limiter';

export {
  TransactionLimiter,
  createLimiterFromConfig,
} from './utils/limits';

export {
  loadKeypair,
  encryptAndSaveKeypair,
  clearBuffer,
} from './utils/keystore';

export {
  createSecureClient,
  secureClients,
  secureGet,
  securePost,
} from './utils/http';

// Configuration
export { config, validateConfig } from './config';
