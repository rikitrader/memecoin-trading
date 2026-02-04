# Threat Model - Memecoin Trading Infrastructure

## 1. System Overview

**Application Type**: Backend Trading Bot Infrastructure
**Stack**: Node.js / TypeScript
**Chain**: Solana
**Custody Model**: Non-custodial (private keys stored in local JSON files)

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                        TRADING INFRASTRUCTURE                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────┐             │
│  │ Market Maker │   │  LP Manager  │   │  Safeguards  │             │
│  │    (bot)     │   │    (bot)     │   │  (monitor)   │             │
│  └──────┬───────┘   └──────┬───────┘   └──────┬───────┘             │
│         │                  │                  │                      │
│         └────────────┬─────┴─────────────┬────┘                      │
│                      │                   │                           │
│              ┌───────▼───────┐   ┌───────▼───────┐                  │
│              │ Jupiter API   │   │  Alert Svc   │                  │
│              │ (swap routes) │   │ (TG/Discord) │                  │
│              └───────┬───────┘   └───────────────┘                  │
│                      │                                               │
│              ┌───────▼───────┐                                      │
│              │  Jito Bundle  │                                      │
│              │ (MEV Protect) │                                      │
│              └───────┬───────┘                                      │
│                      │                                               │
│  ┌───────────────────▼───────────────────┐                          │
│  │           TRUST BOUNDARY              │                          │
│  └───────────────────┬───────────────────┘                          │
│                      │                                               │
│              ┌───────▼───────┐                                      │
│              │   Solana RPC  │                                      │
│              │   (Mainnet)   │                                      │
│              └───────────────┘                                      │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

## 2. Assets (What We're Protecting)

| Asset | Criticality | Location |
|-------|-------------|----------|
| Trading Wallet Private Key | **CRITICAL** | `./keys/trading-wallet.json` |
| Jito Auth Keypair | HIGH | `./keys/jito-auth.json` |
| SOL Balance | **CRITICAL** | On-chain wallet |
| Token Balance | **CRITICAL** | On-chain ATA |
| LP Position | HIGH | Raydium pool |
| Telegram Bot Token | MEDIUM | `.env` file |
| Discord Webhook URL | MEDIUM | `.env` file |
| Helius API Key | MEDIUM | `.env` file |
| Trading Configuration | LOW | `.env` file |

## 3. Trust Boundaries

### Boundary 1: Local System ↔ External APIs
- Jupiter API (quote, swap)
- Jito Block Engine (bundles)
- Solana RPC (transactions)
- Telegram API (alerts)
- Discord Webhooks (alerts)

### Boundary 2: Application ↔ Filesystem
- Private key files (read-only)
- Environment variables
- Log files

### Boundary 3: Application ↔ Chain
- Transaction signing
- Balance queries
- Subscription to logs

## 4. Attacker Profiles

### A1: External Attacker (Network)
- **Capabilities**: Network MITM, RPC manipulation, API spoofing
- **Goals**: Steal funds, manipulate prices, cause financial loss
- **Entry Points**: RPC responses, Jupiter quotes, Jito responses

### A2: Compromised Dependency (Supply Chain)
- **Capabilities**: Code execution within process
- **Goals**: Exfiltrate keys, inject malicious transactions
- **Entry Points**: npm packages (609 dependencies)

### A3: Insider Threat
- **Capabilities**: Access to server, env files, key files
- **Goals**: Direct key theft, configuration manipulation
- **Entry Points**: SSH access, file system access

### A4: MEV Searcher / Sandwich Attacker
- **Capabilities**: Transaction ordering, mempool observation
- **Goals**: Profit extraction from swaps
- **Entry Points**: Public mempool (mitigated by Jito)

## 5. Critical Flows & Abuse Cases

### Flow 1: Wallet Initialization
```
Keypair loaded from JSON file → Used for all signing
```
**Abuse Cases**:
- Key file stolen by compromised dependency
- Key file left in logs
- Key file with weak file permissions

### Flow 2: Swap Execution
```
Get quote → Build transaction → Sign → Send via Jito
```
**Abuse Cases**:
- Malicious quote from Jupiter (bad route)
- Transaction replay (unlikely on Solana due to blockhash)
- Slippage exploitation

### Flow 3: LP Management
```
Monitor position → Collect fees → Auto-compound
```
**Abuse Cases**:
- Impermanent loss manipulation
- Flash loan attacks on pool price

### Flow 4: Alert Dispatch
```
Anomaly detected → Format message → Send to TG/Discord
```
**Abuse Cases**:
- Token leakage in logs
- Log injection attacks
- Alert fatigue exploitation

## 6. Data Flow Diagram

```
┌──────────────────────────────────────────────────────────────────┐
│                         DATA FLOWS                                │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  [ENV VARS] ──────┬──► CONFIG MODULE ──┬──► BOTS                 │
│                   │                    │                          │
│  [KEY FILES] ─────┘                    └──► JITO/JUPITER CLIENTS │
│                                                                   │
│  [SOLANA RPC] ◄────────────────────────────► BOTS               │
│       │                                                           │
│       ▼                                                           │
│  [TRANSACTION LOGS] ──► SAFEGUARDS ──► ALERTS ──► [TG/DISCORD]  │
│                                                                   │
└──────────────────────────────────────────────────────────────────┘
```

## 7. Security Assumptions

| Assumption | Risk If Violated |
|------------|------------------|
| Private keys stored securely on disk | Complete fund loss |
| Solana RPC is honest | Transaction manipulation |
| Jupiter returns fair quotes | Unfavorable swaps |
| Jito bundles are atomic | MEV extraction |
| Server is not compromised | Total system compromise |
| Dependencies are safe | Arbitrary code execution |

## 8. Out of Scope

- Smart contract security (Anchor programs)
- Frontend security (no frontend)
- Database security (no database)
- User authentication (no users)
