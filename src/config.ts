/**
 * Trading Infrastructure Configuration
 * Addresses: SEC-003 (Environment Variable Validation)
 */

import 'dotenv/config';
import { isValidPublicKey, isValidUrl, isPositiveNumber, isNonNegativeNumber } from './utils/validation';

export const config = {
  // Solana
  solanaRpcUrl: process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
  solanaWsUrl: process.env.SOLANA_WS_URL || 'wss://api.mainnet-beta.solana.com',
  heliusApiKey: process.env.HELIUS_API_KEY || '',

  // Jito MEV Protection
  jitoBlockEngineUrl: process.env.JITO_BLOCK_ENGINE_URL || 'https://mainnet.block-engine.jito.wtf',
  jitoAuthKeypair: process.env.JITO_AUTH_KEYPAIR || '',

  // Wallets
  tradingWalletKeypair: process.env.TRADING_WALLET_KEYPAIR || './keys/trading-wallet.json',
  treasuryWallet: process.env.TREASURY_WALLET || '',

  // Token
  tokenMint: process.env.TOKEN_MINT || '',
  quoteMint: process.env.QUOTE_MINT || 'So11111111111111111111111111111111111111112', // SOL

  // Market Maker Settings
  mmEnabled: process.env.MM_ENABLED === 'true',
  mmSpreadBps: parseInt(process.env.MM_SPREAD_BPS || '50', 10),
  mmOrderSizeSol: parseFloat(process.env.MM_ORDER_SIZE_SOL || '0.5'),
  mmRebalanceThreshold: parseFloat(process.env.MM_REBALANCE_THRESHOLD || '0.1'),
  mmMaxInventoryTokens: parseInt(process.env.MM_MAX_INVENTORY_TOKENS || '1000000', 10),
  mmMinInventorySol: parseFloat(process.env.MM_MIN_INVENTORY_SOL || '5'),

  // LP Manager Settings
  lpPoolId: process.env.LP_POOL_ID || '',
  lpRebalanceIntervalMs: parseInt(process.env.LP_REBALANCE_INTERVAL_MS || '60000', 10),
  lpFeeCollectThresholdSol: parseFloat(process.env.LP_FEE_COLLECT_THRESHOLD_SOL || '0.1'),
  lpAutoCompound: process.env.LP_AUTO_COMPOUND === 'true',

  // Safeguard Settings
  safeguardWhaleThresholdPercent: parseFloat(process.env.SAFEGUARD_WHALE_THRESHOLD_PERCENT || '2'),
  safeguardPriceDropTriggerPercent: parseFloat(process.env.SAFEGUARD_PRICE_DROP_TRIGGER_PERCENT || '15'),
  safeguardVolumeSpikeMultiplier: parseFloat(process.env.SAFEGUARD_VOLUME_SPIKE_MULTIPLIER || '10'),
  safeguardAutoPauseEnabled: process.env.SAFEGUARD_AUTO_PAUSE_ENABLED === 'true',

  // Alerts
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramAlertChatId: process.env.TELEGRAM_ALERT_CHAT_ID || '',
  discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL || '',

  // Redis
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  // Transaction Limits (SEC-008)
  maxTxAmountSol: parseFloat(process.env.MAX_TX_AMOUNT_SOL || '10'),
  maxDailyAmountSol: parseFloat(process.env.MAX_DAILY_AMOUNT_SOL || '100'),
};

/**
 * Comprehensive config validation
 * Validates required fields, format constraints, and security bounds
 */
export function validateConfig(): void {
  const errors: string[] = [];

  // Required fields
  if (!config.tokenMint) {
    errors.push('TOKEN_MINT is required');
  }

  // PublicKey format validation (SEC-012)
  if (config.tokenMint && !isValidPublicKey(config.tokenMint)) {
    errors.push('TOKEN_MINT must be a valid Solana public key');
  }

  if (config.quoteMint && !isValidPublicKey(config.quoteMint)) {
    errors.push('QUOTE_MINT must be a valid Solana public key');
  }

  if (config.treasuryWallet && !isValidPublicKey(config.treasuryWallet)) {
    errors.push('TREASURY_WALLET must be a valid Solana public key');
  }

  if (config.lpPoolId && !isValidPublicKey(config.lpPoolId)) {
    errors.push('LP_POOL_ID must be a valid Solana public key');
  }

  // URL format validation
  if (!isValidUrl(config.solanaRpcUrl)) {
    errors.push('SOLANA_RPC_URL must be a valid URL');
  }

  if (!isValidUrl(config.solanaWsUrl)) {
    errors.push('SOLANA_WS_URL must be a valid WebSocket URL');
  }

  if (!isValidUrl(config.jitoBlockEngineUrl)) {
    errors.push('JITO_BLOCK_ENGINE_URL must be a valid URL');
  }

  if (config.discordWebhookUrl && !isValidUrl(config.discordWebhookUrl)) {
    errors.push('DISCORD_WEBHOOK_URL must be a valid URL');
  }

  // Numeric bounds validation
  if (!isNonNegativeNumber(config.mmSpreadBps)) {
    errors.push('MM_SPREAD_BPS must be a non-negative number');
  }

  if (!isPositiveNumber(config.mmOrderSizeSol)) {
    errors.push('MM_ORDER_SIZE_SOL must be a positive number');
  }

  if (!isPositiveNumber(config.maxTxAmountSol)) {
    errors.push('MAX_TX_AMOUNT_SOL must be a positive number');
  }

  if (!isPositiveNumber(config.maxDailyAmountSol)) {
    errors.push('MAX_DAILY_AMOUNT_SOL must be a positive number');
  }

  if (config.maxTxAmountSol > config.maxDailyAmountSol) {
    errors.push('MAX_TX_AMOUNT_SOL cannot exceed MAX_DAILY_AMOUNT_SOL');
  }

  // Safeguard bounds
  if (config.safeguardWhaleThresholdPercent <= 0 || config.safeguardWhaleThresholdPercent > 100) {
    errors.push('SAFEGUARD_WHALE_THRESHOLD_PERCENT must be between 0 and 100');
  }

  if (config.safeguardPriceDropTriggerPercent <= 0 || config.safeguardPriceDropTriggerPercent > 100) {
    errors.push('SAFEGUARD_PRICE_DROP_TRIGGER_PERCENT must be between 0 and 100');
  }

  if (config.safeguardVolumeSpikeMultiplier <= 1) {
    errors.push('SAFEGUARD_VOLUME_SPIKE_MULTIPLIER must be greater than 1');
  }

  // Throw all errors at once
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n  - ${errors.join('\n  - ')}`);
  }
}
