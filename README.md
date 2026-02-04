# Memecoin Trading Infrastructure

[![Security Audit](https://img.shields.io/badge/Security-Audited-green.svg)](./security_audit/REPORT.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![Solana](https://img.shields.io/badge/Solana-Mainnet-purple.svg)](https://solana.com/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-green.svg)](https://nodejs.org/)
[![Tests](https://img.shields.io/badge/Tests-46%20passing-brightgreen.svg)](./src/__tests__)

Production-grade automated trading infrastructure for Solana memecoins. Built with security-first principles, MEV protection, and comprehensive monitoring.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [Security](#security)
- [API Reference](#api-reference)
- [Testing](#testing)
- [Deployment](#deployment)
- [License](#license)
- [Disclaimer](#disclaimer)

---

## Overview

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                      MEMECOIN TRADING INFRASTRUCTURE                          ║
║                                                                               ║
║   A production-ready trading system for Solana memecoins featuring:           ║
║                                                                               ║
║   ✓ Automated Market Making with dynamic spread adjustment                    ║
║   ✓ LP Position Management with auto-compounding                              ║
║   ✓ Real-time Safeguard Monitoring with circuit breakers                      ║
║   ✓ MEV Protection via Jito bundles                                           ║
║   ✓ Multi-channel Alerts (Telegram/Discord)                                   ║
║   ✓ Security-hardened with encrypted keystores                                ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

---

## Architecture

### System Overview

```
                              ┌─────────────────────┐
                              │   SOLANA MAINNET    │
                              │                     │
                              │  ┌───────────────┐  │
                              │  │ Raydium Pool  │  │
                              │  └───────┬───────┘  │
                              │          │          │
                              │  ┌───────▼───────┐  │
                              │  │ Jupiter Agg   │  │
                              │  └───────┬───────┘  │
                              │          │          │
                              │  ┌───────▼───────┐  │
                              │  │ Jito Bundle   │  │
                              │  └───────┬───────┘  │
                              └──────────┼──────────┘
                                         │
                    ┌────────────────────┼────────────────────┐
                    │                    │                    │
           ┌────────▼────────┐  ┌────────▼────────┐  ┌────────▼────────┐
           │  MARKET MAKER   │  │   LP MANAGER    │  │   SAFEGUARDS    │
           │                 │  │                 │  │                 │
           │ • Quote/Bid     │  │ • Position Mgmt │  │ • Price Monitor │
           │ • Spread Calc   │  │ • Fee Collect   │  │ • Whale Detect  │
           │ • Inventory     │  │ • Rebalance     │  │ • Volume Spike  │
           │ • Rebalance     │  │ • Compound      │  │ • Circuit Break │
           └────────┬────────┘  └────────┬────────┘  └────────┬────────┘
                    │                    │                    │
                    └────────────────────┼────────────────────┘
                                         │
                              ┌──────────▼──────────┐
                              │    ALERT SERVICE    │
                              │                     │
                              │  ┌───────┐ ┌─────┐  │
                              │  │ Tele  │ │ Dis │  │
                              │  │ gram  │ │cord │  │
                              │  └───────┘ └─────┘  │
                              └─────────────────────┘
```

### Data Flow

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                              TRANSACTION FLOW                                 ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║   ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐              ║
║   │  Input   │───▶│ Validate │───▶│  Build   │───▶│  Submit  │              ║
║   │  Signal  │    │  Params  │    │   Tx     │    │  Bundle  │              ║
║   └──────────┘    └──────────┘    └──────────┘    └──────────┘              ║
║        │               │               │               │                     ║
║        ▼               ▼               ▼               ▼                     ║
║   ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐              ║
║   │  Price   │    │ Slippage │    │   MEV    │    │  Jito    │              ║
║   │  Feed    │    │  Check   │    │ Protect  │    │  Block   │              ║
║   │ (Jupiter)│    │  (≤5%)   │    │  (Jito)  │    │  Engine  │              ║
║   └──────────┘    └──────────┘    └──────────┘    └──────────┘              ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

### Security Layers

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                            SECURITY ARCHITECTURE                              ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║   LAYER 1: INPUT VALIDATION                                                   ║
║   ┌─────────────────────────────────────────────────────────────────────────┐ ║
║   │  • Slippage bounds (max 5%)          • PublicKey format validation      │ ║
║   │  • URL format validation              • Numeric range checks            │ ║
║   └─────────────────────────────────────────────────────────────────────────┘ ║
║                                      │                                        ║
║                                      ▼                                        ║
║   LAYER 2: TRANSACTION LIMITS                                                 ║
║   ┌─────────────────────────────────────────────────────────────────────────┐ ║
║   │  • Per-transaction cap (default: 10 SOL)                                │ ║
║   │  • Daily volume cap (default: 100 SOL)                                  │ ║
║   │  • Automatic daily reset                                                │ ║
║   └─────────────────────────────────────────────────────────────────────────┘ ║
║                                      │                                        ║
║                                      ▼                                        ║
║   LAYER 3: RATE LIMITING                                                      ║
║   ┌─────────────────────────────────────────────────────────────────────────┐ ║
║   │  • Jupiter API: 10 req/sec        • Jito API: 5 req/sec                 │ ║
║   │  • Solana RPC: 40 req/sec         • Alerts: 1 req/sec                   │ ║
║   └─────────────────────────────────────────────────────────────────────────┘ ║
║                                      │                                        ║
║                                      ▼                                        ║
║   LAYER 4: KEY PROTECTION                                                     ║
║   ┌─────────────────────────────────────────────────────────────────────────┐ ║
║   │  • AES-256-GCM encryption         • scrypt key derivation (N=16384)    │ ║
║   │  • Memory clearing                 • File permissions (600)             │ ║
║   └─────────────────────────────────────────────────────────────────────────┘ ║
║                                      │                                        ║
║                                      ▼                                        ║
║   LAYER 5: NETWORK SECURITY                                                   ║
║   ┌─────────────────────────────────────────────────────────────────────────┐ ║
║   │  • TLS 1.2+ enforcement           • Certificate verification            │ ║
║   │  • HTTPS required in production   • Auth header sanitization            │ ║
║   └─────────────────────────────────────────────────────────────────────────┘ ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

### Module Dependency Graph

```
                           ┌─────────────────┐
                           │    index.ts     │
                           │   (exports)     │
                           └────────┬────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        │                           │                           │
        ▼                           ▼                           ▼
┌───────────────┐          ┌───────────────┐          ┌───────────────┐
│ market_maker  │          │  lp_manager   │          │  safeguards   │
│   index.ts    │          │   index.ts    │          │   index.ts    │
└───────┬───────┘          └───────┬───────┘          └───────┬───────┘
        │                          │                          │
        └──────────────────────────┼──────────────────────────┘
                                   │
        ┌──────────────────────────┼──────────────────────────┐
        │                          │                          │
        ▼                          ▼                          ▼
┌───────────────┐          ┌───────────────┐          ┌───────────────┐
│  utils/jito   │          │ utils/jupiter │          │ utils/alerts  │
│   jito.ts     │          │  jupiter.ts   │          │   alerts.ts   │
└───────────────┘          └───────────────┘          └───────────────┘
        │                          │                          │
        └──────────────────────────┼──────────────────────────┘
                                   │
        ┌──────────────────────────┼──────────────────────────┐
        │                          │                          │
        ▼                          ▼                          ▼
┌───────────────┐          ┌───────────────┐          ┌───────────────┐
│ utils/http.ts │          │utils/keystore │          │utils/limits.ts│
│(secure client)│          │  keystore.ts  │          │(tx limiter)   │
└───────────────┘          └───────────────┘          └───────────────┘
        │                          │                          │
        └──────────────────────────┼──────────────────────────┘
                                   │
                                   ▼
                          ┌───────────────┐
                          │  config.ts    │
                          │ (validation)  │
                          └───────────────┘
```

---

## Features

### Core Trading Features

| Feature | Description | Status |
|---------|-------------|--------|
| Market Making | Two-sided liquidity with dynamic spreads | ✅ Production |
| LP Management | Position tracking, fee collection, rebalancing | ✅ Production |
| MEV Protection | Jito bundle submission for sandwich attack prevention | ✅ Production |
| Swap Routing | Jupiter aggregator integration for best execution | ✅ Production |

### Security Features

| Feature | Description | Implementation |
|---------|-------------|----------------|
| Encrypted Keystore | AES-256-GCM with scrypt KDF | `utils/keystore.ts` |
| Input Validation | Slippage, PublicKey, URL validation | `utils/validation.ts` |
| Transaction Limits | Per-tx and daily caps | `utils/limits.ts` |
| Rate Limiting | Sliding window for all APIs | `utils/rate-limiter.ts` |
| Secure HTTP | TLS 1.2+ enforcement | `utils/http.ts` |

### Monitoring Features

| Feature | Threshold | Action |
|---------|-----------|--------|
| Whale Detection | >2% supply transfer | Alert |
| Price Monitoring | >15% drop | Alert + Optional Pause |
| Volume Spikes | >10x normal | Alert |
| Pump & Dump | +20% then -15% | Auto-pause |

---

## Installation

### Prerequisites

```
┌─────────────────────────────────────────┐
│           PREREQUISITES                  │
├─────────────────────────────────────────┤
│  • Node.js 20+                          │
│  • npm 10+                              │
│  • Solana CLI (optional)                │
│  • Git                                  │
└─────────────────────────────────────────┘
```

### Quick Start

```bash
# Clone the repository
git clone https://github.com/your-org/memecoin-trading.git
cd memecoin-trading

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit configuration (REQUIRED: set TOKEN_MINT)
nano .env

# Build
npm run build

# Run tests
npm test

# Start (after configuration)
npm run start:market-maker
```

### Directory Structure

```
trading/
├── .env.example              # Environment template
├── .eslintrc.js              # ESLint configuration
├── .github/
│   └── workflows/
│       └── security.yml      # CI/CD security pipeline
├── .gitignore                # Git ignore rules
├── jest.config.js            # Jest test configuration
├── keys/                     # Keypair directory (git-ignored)
│   ├── .gitkeep
│   └── KEYSTORE_FORMAT.md    # Keystore documentation
├── LICENSE                   # MIT License
├── package.json              # Dependencies & scripts
├── README.md                 # This file
├── security_audit/           # Security audit artifacts
│   ├── CI_SECURITY.yml       # CI template
│   ├── FINDINGS.json         # Detailed findings
│   ├── REMEDIATION_PLAN.md   # Fix guide
│   └── REPORT.md             # Executive summary
├── src/
│   ├── config.ts             # Configuration + validation
│   ├── index.ts              # Module exports
│   ├── __tests__/            # Test suites (46 tests)
│   │   ├── security/         # Security regression
│   │   └── smoke.test.ts     # Smoke tests
│   ├── lp_manager/
│   │   └── index.ts          # LP position management
│   ├── market_maker/
│   │   └── index.ts          # Market making bot
│   ├── mev_protection/
│   │   └── jito.ts           # Jito MEV protection
│   ├── safeguards/
│   │   └── index.ts          # Monitoring & alerts
│   └── utils/
│       ├── alerts.ts         # Telegram/Discord
│       ├── http.ts           # Secure HTTP client
│       ├── jupiter.ts        # Jupiter aggregator
│       ├── keystore.ts       # Encrypted keys
│       ├── limits.ts         # Transaction limits
│       ├── logger.ts         # Structured logging
│       ├── rate-limiter.ts   # API rate limiting
│       └── validation.ts     # Input validation
└── tsconfig.json             # TypeScript config
```

---

## Configuration

### Environment Variables

```bash
# ═══════════════════════════════════════════════════════════════════════════════
# SOLANA CONNECTION
# ═══════════════════════════════════════════════════════════════════════════════
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
SOLANA_WS_URL=wss://api.mainnet-beta.solana.com
HELIUS_API_KEY=                    # Recommended for production

# ═══════════════════════════════════════════════════════════════════════════════
# JITO MEV PROTECTION
# ═══════════════════════════════════════════════════════════════════════════════
JITO_BLOCK_ENGINE_URL=https://mainnet.block-engine.jito.wtf
JITO_AUTH_KEYPAIR=                 # Path to Jito auth keypair

# ═══════════════════════════════════════════════════════════════════════════════
# WALLETS
# ═══════════════════════════════════════════════════════════════════════════════
TRADING_WALLET_KEYPAIR=./keys/trading-wallet.json
WALLET_PASSWORD=                   # For encrypted keystore
TREASURY_WALLET=                   # Treasury public key

# ═══════════════════════════════════════════════════════════════════════════════
# TOKEN (REQUIRED)
# ═══════════════════════════════════════════════════════════════════════════════
TOKEN_MINT=                        # Your token mint (REQUIRED)
QUOTE_MINT=So11111111111111111111111111111111111111112  # SOL

# ═══════════════════════════════════════════════════════════════════════════════
# MARKET MAKER
# ═══════════════════════════════════════════════════════════════════════════════
MM_ENABLED=false
MM_SPREAD_BPS=50                   # 0.5% spread
MM_ORDER_SIZE_SOL=0.5
MM_REBALANCE_THRESHOLD=0.1
MM_MAX_INVENTORY_TOKENS=1000000
MM_MIN_INVENTORY_SOL=5

# ═══════════════════════════════════════════════════════════════════════════════
# LP MANAGER
# ═══════════════════════════════════════════════════════════════════════════════
LP_POOL_ID=                        # Raydium pool ID
LP_REBALANCE_INTERVAL_MS=60000
LP_FEE_COLLECT_THRESHOLD_SOL=0.1
LP_AUTO_COMPOUND=true

# ═══════════════════════════════════════════════════════════════════════════════
# SAFEGUARDS
# ═══════════════════════════════════════════════════════════════════════════════
SAFEGUARD_WHALE_THRESHOLD_PERCENT=2
SAFEGUARD_PRICE_DROP_TRIGGER_PERCENT=15
SAFEGUARD_VOLUME_SPIKE_MULTIPLIER=10
SAFEGUARD_AUTO_PAUSE_ENABLED=false

# ═══════════════════════════════════════════════════════════════════════════════
# TRANSACTION LIMITS
# ═══════════════════════════════════════════════════════════════════════════════
MAX_TX_AMOUNT_SOL=10               # Per-transaction
MAX_DAILY_AMOUNT_SOL=100           # Daily cap

# ═══════════════════════════════════════════════════════════════════════════════
# ALERTS
# ═══════════════════════════════════════════════════════════════════════════════
TELEGRAM_BOT_TOKEN=
TELEGRAM_ALERT_CHAT_ID=
DISCORD_WEBHOOK_URL=

# ═══════════════════════════════════════════════════════════════════════════════
# REDIS (Optional)
# ═══════════════════════════════════════════════════════════════════════════════
REDIS_URL=redis://localhost:6379
```

### Configuration Validation

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                         CONFIGURATION VALIDATION                              ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║  REQUIRED FIELDS                                                              ║
║  ├── TOKEN_MINT              Must be valid Solana PublicKey                   ║
║  └── TRADING_WALLET          File must exist                                  ║
║                                                                               ║
║  FORMAT VALIDATION                                                            ║
║  ├── *_MINT                  Base58, 32-44 characters                         ║
║  ├── *_URL                   Valid URL (http/https/ws/wss)                    ║
║  └── *_WALLET                Valid Solana PublicKey                           ║
║                                                                               ║
║  RANGE VALIDATION                                                             ║
║  ├── MM_SPREAD_BPS           0-1000 (0-10%)                                   ║
║  ├── *_PERCENT               0-100                                            ║
║  └── *_SOL                   Positive number                                  ║
║                                                                               ║
║  SECURITY VALIDATION                                                          ║
║  ├── MAX_TX < MAX_DAILY      Per-tx cannot exceed daily                       ║
║  └── VOLUME_SPIKE > 1        Must be greater than 1x                          ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

---

## Usage

### Basic Usage

```typescript
import { MarketMaker, LPManager, SafeguardSystem, validateConfig } from '@memecoin/trading';

// Validate configuration first
validateConfig();

// Start market maker
const mm = new MarketMaker();
await mm.start();

// Start LP manager
const lp = new LPManager();
await lp.start();

// Start safeguards
const safeguards = new SafeguardSystem();
await safeguards.start();
```

### Using Security Utilities

```typescript
import {
  validateSlippage,
  RateLimiter,
  TransactionLimiter,
  loadKeypair,
  createSecureClient,
} from '@memecoin/trading';
import Decimal from 'decimal.js';

// Validate slippage (throws if > 5%)
validateSlippage(100); // 1% - OK
validateSlippage(600); // 6% - throws!

// Rate limiting
const limiter = new RateLimiter({ maxRequests: 10, windowMs: 1000 });
await limiter.acquire();

// Transaction limits
const txLimiter = new TransactionLimiter({
  maxPerTransaction: new Decimal(10),
  maxDailyTotal: new Decimal(100),
});
txLimiter.checkLimit(new Decimal(5));
txLimiter.recordTransaction(new Decimal(5));

// Encrypted keystore
const secretKey = loadKeypair('./keys/wallet.json', process.env.WALLET_PASSWORD);

// Secure HTTP client
const client = createSecureClient({ baseURL: 'https://api.example.com' });
```

### MEV Protection with Jito

```typescript
import { JitoClient, AntiMEVTransactionBuilder } from '@memecoin/trading';

// Send single transaction
const jito = new JitoClient();
await jito.sendTransaction(tx, payer, 10000); // 0.00001 SOL tip

// Bundle multiple transactions
const builder = new AntiMEVTransactionBuilder();
const bundleId = await builder
  .add(tx1)
  .add(tx2)
  .execute(payer);
```

---

## Security

### Audit Status

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                           SECURITY AUDIT STATUS                               ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║   Risk Posture:     LOW (Post-Remediation)                                    ║
║   Audit Date:       2026-02-04                                                ║
║                                                                               ║
║   ┌──────────┬───────┬────────────┬───────────┐                              ║
║   │ Severity │ Found │ Remediated │ Remaining │                              ║
║   ├──────────┼───────┼────────────┼───────────┤                              ║
║   │ Critical │   0   │     -      │     0     │                              ║
║   │ High     │   2   │     1      │     1*    │                              ║
║   │ Medium   │   6   │     6      │     0     │                              ║
║   │ Low      │   4   │     0      │     4     │                              ║
║   └──────────┴───────┴────────────┴───────────┘                              ║
║                                                                               ║
║   * Remaining HIGH: bigint-buffer CVE (transitive dependency)                 ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

See [security_audit/REPORT.md](./security_audit/REPORT.md) for full details.

### Key Management

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                          ENCRYPTED KEYSTORE FORMAT                            ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║   {                                                                           ║
║     "version": 1,                                                             ║
║     "algorithm": "aes-256-gcm",                                               ║
║     "salt": "<32 bytes hex>",                                                 ║
║     "iv": "<16 bytes hex>",                                                   ║
║     "authTag": "<16 bytes hex>",                                              ║
║     "ciphertext": "<encrypted key hex>"                                       ║
║   }                                                                           ║
║                                                                               ║
║   Key Derivation: scrypt (N=16384, r=8, p=1)                                  ║
║   Encryption: AES-256-GCM (authenticated)                                     ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

### CI/CD Security Pipeline

```yaml
# .github/workflows/security.yml
# Triggers: push, PR, weekly schedule

Jobs:
  ├── dependency-audit    # npm audit (fail on critical)
  ├── secrets-scan        # TruffleHog verification
  ├── static-analysis     # ESLint + TypeScript strict
  ├── security-tests      # 46 regression tests
  ├── config-validation   # Validates rejection of bad config
  └── generate-report     # Summary + artifacts
```

---

## API Reference

### Exports

```typescript
// Core Modules
export { MarketMaker } from './market_maker';
export { LPManager } from './lp_manager';
export { SafeguardSystem } from './safeguards';
export { JitoClient, AntiMEVTransactionBuilder } from './mev_protection/jito';

// Utilities
export { JupiterClient } from './utils/jupiter';
export { AlertService, AlertLevel } from './utils/alerts';
export { logger } from './utils/logger';

// Security Utilities
export { validateSlippage, isValidPublicKey, isValidUrl } from './utils/validation';
export { RateLimiter, rateLimiters } from './utils/rate-limiter';
export { TransactionLimiter, createLimiterFromConfig } from './utils/limits';
export { loadKeypair, encryptAndSaveKeypair, clearBuffer } from './utils/keystore';
export { createSecureClient, secureClients, secureGet, securePost } from './utils/http';

// Configuration
export { config, validateConfig } from './config';
```

---

## Testing

```bash
# Run all tests
npm test

# Run security tests only
npm test -- --testPathPattern=security

# Run with coverage
npm test -- --coverage
```

### Test Coverage

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                              TEST RESULTS                                     ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║   Test Suites: 4 passed, 4 total                                              ║
║   Tests:       46 passed, 46 total                                            ║
║                                                                               ║
║   ├── Configuration Security    (10 tests)                                    ║
║   ├── Validation Security       (9 tests)                                     ║
║   ├── Logging Security          (16 tests)                                    ║
║   └── Smoke Tests               (11 tests)                                    ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

---

## Deployment

### Pre-Deployment Checklist

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                        PRE-DEPLOYMENT CHECKLIST                               ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║   □ All tests passing                    npm test                             ║
║   □ Lint passing                         npm run lint                         ║
║   □ Build successful                     npm run build                        ║
║   □ Environment variables configured     Edit .env                            ║
║   □ Keypair encrypted                    Not plaintext JSON                   ║
║   □ Transaction limits set               MAX_TX_AMOUNT_SOL                    ║
║   □ Alerts configured                    TELEGRAM/DISCORD                     ║
║   □ RPC endpoint reliable                Helius recommended                   ║
║   □ Sufficient SOL for gas               Check balance                        ║
║   □ Token mint verified                  Solscan/Explorer                     ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

### Production Commands

```bash
# Build
npm run build

# Start services
npm run start:market-maker
npm run start:lp-manager
npm run start:safeguards
```

### Cost Estimates

| Service | Cost |
|---------|------|
| Helius RPC | $0-150/month |
| Jito Tips | ~$0.00001-0.0001/tx |
| Server (VPS) | $20-50/month |
| Alerts | Free (Telegram/Discord) |

---

## License

This project is licensed under the **MIT License**.

```
MIT License

Copyright (c) 2024-2026 Memecoin Trading Infrastructure Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Third-Party Licenses

| Package | License | Usage |
|---------|---------|-------|
| @solana/web3.js | MIT | Solana blockchain SDK |
| @solana/spl-token | MIT | SPL token operations |
| @raydium-io/raydium-sdk-v2 | GPL-3.0 | Raydium LP operations |
| axios | MIT | HTTP client |
| decimal.js | MIT | Precise decimal math |
| pino | MIT | Structured logging |
| dotenv | BSD-2-Clause | Environment config |
| typescript | Apache-2.0 | TypeScript compiler |
| jest | MIT | Testing framework |
| ts-jest | MIT | TypeScript Jest preset |
| eslint | MIT | Code linting |
| @typescript-eslint/* | BSD-2-Clause | TypeScript ESLint |

---

## Disclaimer

```
╔═══════════════════════════════════════════════════════════════════════════════╗
║                              ⚠️  DISCLAIMER  ⚠️                                ║
╠═══════════════════════════════════════════════════════════════════════════════╣
║                                                                               ║
║   THIS SOFTWARE IS PROVIDED FOR EDUCATIONAL AND INFORMATIONAL PURPOSES        ║
║   ONLY. IT IS NOT INTENDED AS FINANCIAL ADVICE.                               ║
║                                                                               ║
║   CRYPTOCURRENCY TRADING INVOLVES SUBSTANTIAL RISK OF LOSS AND IS NOT         ║
║   SUITABLE FOR ALL INVESTORS. PAST PERFORMANCE IS NOT INDICATIVE OF           ║
║   FUTURE RESULTS.                                                             ║
║                                                                               ║
║   BY USING THIS SOFTWARE, YOU ACKNOWLEDGE THAT:                               ║
║                                                                               ║
║   1. You are solely responsible for any trading decisions                     ║
║   2. You understand the risks involved in cryptocurrency trading              ║
║   3. You will not hold the authors liable for any losses                      ║
║   4. You will comply with all applicable laws and regulations                 ║
║   5. You have tested thoroughly on devnet before mainnet                      ║
║                                                                               ║
║   THE AUTHORS MAKE NO REPRESENTATIONS OR WARRANTIES OF ANY KIND,              ║
║   EXPRESS OR IMPLIED, ABOUT THE COMPLETENESS, ACCURACY, RELIABILITY,          ║
║   SUITABILITY, OR AVAILABILITY OF THIS SOFTWARE.                              ║
║                                                                               ║
║   USE AT YOUR OWN RISK.                                                       ║
║                                                                               ║
╚═══════════════════════════════════════════════════════════════════════════════╝
```

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Run tests (`npm test`)
4. Commit changes (`git commit -m 'Add amazing feature'`)
5. Push to branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

---

## Support

- **Issues**: [GitHub Issues](https://github.com/your-org/memecoin-trading/issues)
- **Security**: Report vulnerabilities via private disclosure

---

<p align="center">
  Built with ❤️ for the Solana ecosystem
</p>
