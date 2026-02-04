# Remediation Plan

## Overview

This document outlines the specific fixes for each security finding, including code patches and implementation guidance.

---

## Phase 1: Fix Now (Critical Path)

### SEC-002: Private Key Encryption

**Current State**: Keys read from plaintext JSON files
**Target State**: Support encrypted keystore with password

**Fix Implementation**:

```typescript
// src/utils/keystore.ts (NEW FILE)
import * as crypto from 'crypto';
import * as fs from 'fs';

interface EncryptedKeystore {
  version: 1;
  ciphertext: string;
  iv: string;
  salt: string;
  algorithm: 'aes-256-gcm';
}

export function loadKeypair(path: string, password?: string): Uint8Array {
  const content = fs.readFileSync(path, 'utf-8');
  const data = JSON.parse(content);

  // Check if encrypted format
  if (data.version === 1 && data.ciphertext) {
    if (!password) {
      throw new Error('Password required for encrypted keystore');
    }
    return decryptKeystore(data, password);
  }

  // Legacy plaintext format
  return Uint8Array.from(data);
}

function decryptKeystore(keystore: EncryptedKeystore, password: string): Uint8Array {
  const salt = Buffer.from(keystore.salt, 'hex');
  const iv = Buffer.from(keystore.iv, 'hex');
  const key = crypto.scryptSync(password, salt, 32);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.from(keystore.ciphertext, 'hex');

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final()
  ]);

  return Uint8Array.from(decrypted);
}
```

**Update Usage**:
```typescript
// In market_maker/index.ts, lp_manager/index.ts, jito.ts
import { loadKeypair } from '../utils/keystore';

this.wallet = Keypair.fromSecretKey(
  loadKeypair(config.tradingWalletKeypair, process.env.WALLET_PASSWORD)
);
```

---

### SEC-003: Configuration Validation

**Fix Implementation**:

```typescript
// src/config.ts - Updated validateConfig function
import { PublicKey } from '@solana/web3.js';

export function validateConfig(): void {
  const errors: string[] = [];

  // Required fields
  if (!config.tokenMint) errors.push('TOKEN_MINT is required');
  if (!config.tradingWalletKeypair) errors.push('TRADING_WALLET_KEYPAIR is required');
  if (!config.solanaRpcUrl) errors.push('SOLANA_RPC_URL is required');

  // URL format validation
  if (config.solanaRpcUrl && !isValidUrl(config.solanaRpcUrl)) {
    errors.push('SOLANA_RPC_URL must be a valid URL');
  }
  if (config.jitoBlockEngineUrl && !isValidUrl(config.jitoBlockEngineUrl)) {
    errors.push('JITO_BLOCK_ENGINE_URL must be a valid URL');
  }

  // PublicKey format validation
  try {
    if (config.tokenMint) new PublicKey(config.tokenMint);
  } catch {
    errors.push('TOKEN_MINT is not a valid public key');
  }
  try {
    if (config.quoteMint) new PublicKey(config.quoteMint);
  } catch {
    errors.push('QUOTE_MINT is not a valid public key');
  }

  // Numeric range validation
  if (config.mmSpreadBps < 0 || config.mmSpreadBps > 1000) {
    errors.push('MM_SPREAD_BPS must be between 0 and 1000 (0-10%)');
  }
  if (config.mmOrderSizeSol <= 0) {
    errors.push('MM_ORDER_SIZE_SOL must be positive');
  }
  if (config.mmMaxInventoryTokens <= 0) {
    errors.push('MM_MAX_INVENTORY_TOKENS must be positive');
  }

  // File existence check
  if (config.tradingWalletKeypair && !fs.existsSync(config.tradingWalletKeypair)) {
    errors.push(`Trading wallet keypair not found: ${config.tradingWalletKeypair}`);
  }

  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }
}

function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}
```

---

### SEC-007: Slippage Validation

**Fix Implementation**:

```typescript
// Add to src/utils/validation.ts (NEW FILE)
export const MAX_SLIPPAGE_BPS = 500; // 5% maximum

export function validateSlippage(slippageBps: number): void {
  if (slippageBps < 0) {
    throw new Error('Slippage cannot be negative');
  }
  if (slippageBps > MAX_SLIPPAGE_BPS) {
    throw new Error(`Slippage ${slippageBps}bps exceeds maximum ${MAX_SLIPPAGE_BPS}bps (5%)`);
  }
}
```

**Update market_maker/index.ts**:
```typescript
import { validateSlippage } from '../utils/validation';

private async executeSwap(...) {
  validateSlippage(this.config.spreadBps);
  // ... rest of function
}
```

---

### SEC-008: Transaction Limits

**Fix Implementation**:

```typescript
// Add to src/utils/limits.ts (NEW FILE)
import Decimal from 'decimal.js';
import { logger } from './logger';

interface TransactionLimits {
  maxPerTransaction: Decimal;
  maxDailyTotal: Decimal;
}

class TransactionLimiter {
  private dailyTotal: Decimal = new Decimal(0);
  private lastResetDate: string = '';
  private limits: TransactionLimits;

  constructor(limits: TransactionLimits) {
    this.limits = limits;
  }

  checkLimit(amount: Decimal): void {
    const today = new Date().toISOString().split('T')[0];

    // Reset daily total if new day
    if (today !== this.lastResetDate) {
      this.dailyTotal = new Decimal(0);
      this.lastResetDate = today;
    }

    // Check per-transaction limit
    if (amount.gt(this.limits.maxPerTransaction)) {
      throw new Error(
        `Transaction amount ${amount} exceeds per-transaction limit ${this.limits.maxPerTransaction}`
      );
    }

    // Check daily limit
    const projectedTotal = this.dailyTotal.add(amount);
    if (projectedTotal.gt(this.limits.maxDailyTotal)) {
      throw new Error(
        `Transaction would exceed daily limit. Current: ${this.dailyTotal}, Limit: ${this.limits.maxDailyTotal}`
      );
    }
  }

  recordTransaction(amount: Decimal): void {
    this.dailyTotal = this.dailyTotal.add(amount);
    logger.info({ amount: amount.toString(), dailyTotal: this.dailyTotal.toString() }, 'Transaction recorded');
  }
}

export { TransactionLimiter, TransactionLimits };
```

---

## Phase 2: Fix Next (2 Weeks)

### SEC-004: TLS Configuration

```typescript
// src/utils/http.ts (NEW FILE)
import axios, { AxiosInstance } from 'axios';
import https from 'https';

export function createSecureClient(baseURL?: string): AxiosInstance {
  return axios.create({
    baseURL,
    httpsAgent: new https.Agent({
      rejectUnauthorized: true,
      minVersion: 'TLSv1.2',
    }),
    timeout: 30000,
  });
}
```

### SEC-005: Rate Limiting

```typescript
// src/utils/rate-limiter.ts (NEW FILE)
interface RateLimiterConfig {
  maxRequests: number;
  windowMs: number;
}

export class RateLimiter {
  private requests: number[] = [];
  private config: RateLimiterConfig;

  constructor(config: RateLimiterConfig) {
    this.config = config;
  }

  async acquire(): Promise<void> {
    const now = Date.now();
    this.requests = this.requests.filter(t => now - t < this.config.windowMs);

    if (this.requests.length >= this.config.maxRequests) {
      const waitTime = this.config.windowMs - (now - this.requests[0]);
      await new Promise(resolve => setTimeout(resolve, waitTime));
      return this.acquire();
    }

    this.requests.push(now);
  }
}
```

---

## Phase 3: Fix Later (Maintenance)

### SEC-006: Log Sanitization

```typescript
// src/utils/logger.ts - Add sanitization
function sanitizeForLog(value: unknown): unknown {
  if (typeof value === 'string') {
    return value
      .replace(/[\r\n]/g, ' ')  // Remove newlines
      .replace(/[\x00-\x1F\x7F]/g, '');  // Remove control chars
  }
  if (typeof value === 'object' && value !== null) {
    const sanitized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      sanitized[k] = sanitizeForLog(v);
    }
    return sanitized;
  }
  return value;
}
```

### SEC-010: Health Check

```typescript
// src/utils/health.ts (NEW FILE)
import http from 'http';

export function startHealthServer(port: number = 8080): void {
  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', timestamp: Date.now() }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  server.listen(port);
}
```

---

## Environment Variable Additions

Add to `.env.example`:

```env
# Security Settings
WALLET_PASSWORD=           # Password for encrypted keystore (if used)
MAX_TX_AMOUNT_SOL=10       # Maximum per-transaction amount in SOL
MAX_DAILY_AMOUNT_SOL=100   # Maximum daily trading volume in SOL
HEALTH_CHECK_PORT=8080     # Health check HTTP port
```

---

## Testing After Remediation

After applying fixes, run:

```bash
# Run all tests
npm test

# Run security regression tests
npm test -- --testPathPattern=security

# Verify config validation
npm run start:market-maker  # Should start successfully with valid config
```
