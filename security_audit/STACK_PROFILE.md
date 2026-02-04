# Stack Profile

## Detected Stacks

**STACKS=[A-partial, B-partial]**

This project is a **Node.js TypeScript backend** that interacts with **Solana blockchain** via web3.js (not a full Anchor program).

---

## Stack A: Node.js API (Partial Match)

### A1) Framework
- **Runtime**: Node.js 20+
- **Language**: TypeScript 5.2
- **API style**: No HTTP API (bot-only, no server endpoints)
- **Entry points**: CLI scripts via ts-node

### A2) Auth + Sessions
- **Auth method**: N/A (no users)
- **RBAC model**: N/A
- **Session storage**: N/A

### A3) WalletConnect
- **WC version**: N/A (direct keypair, no WalletConnect)
- **Sign-in flow**: N/A
- **Key storage**: Local JSON files

### A4) Database
- **Database**: None (stateless bot)
- **Access layer**: N/A
- **Connection pooling**: N/A

### A5) Critical Flows
- [x] Deposits (LP management)
- [x] Withdrawals (emergency LP withdraw)
- [x] Swaps (market making)
- [ ] Login/sign-in
- [ ] Admin controls (via env config only)
- [ ] Webhook processing

### A6) Security Gates Required
- [x] Secrets scan + env leak prevention
- [ ] SQLi tests (no SQL)
- [ ] CSRF policy (no web)
- [x] Rate-limit (API calls)
- [x] SSRF allowlist (external APIs)

---

## Stack B: Solana (Partial Match - Client Only)

### B1) Program
- **Type**: Client-side only (not an Anchor program)
- **SDK**: @solana/web3.js 1.95, @solana/spl-token 0.4
- **RPC**: Configurable (default mainnet)

### B2) Accounts + Access Control
- **Authority model**: Single signer (trading wallet)
- **Ownership checks**: Client validates responses
- **CPI calls**: N/A (not on-chain)

### B3) Economic Safety
- **Mint authority**: N/A (trading existing tokens)
- **Limits**: Needs implementation (SEC-008)
- **Oracle usage**: Jupiter quotes (trusted)

### B4) Solana Risks (Client-Side)
- [x] Transaction signing safety
- [x] MEV protection (Jito)
- [ ] Account validation (trusts RPC)
- [x] Slippage handling (needs bounds - SEC-007)

### B5) Test Harness
- **Framework**: Jest + ts-jest
- **Coverage goal**: 80%

---

## Global Context

### G1) Custody Model
**(x) Non-custodial only**
- Trading wallet keypair on local disk
- No user funds management
- Bot controls its own wallet

### G2) Environments
- **Dev**: Local + devnet RPC
- **Prod**: Mainnet RPC
- **CI**: GitHub Actions recommended

### G3) Risk Tolerance
**(x) Medium** - Fail CI on High+ vulnerabilities

---

## Stack-Specific Checklist

### Node.js Security Checklist

| Check | Status | Notes |
|-------|--------|-------|
| npm audit clean | ⚠️ | 4 high (transitive) |
| No eval/exec | ✅ | Not used |
| No dynamic require | ✅ | Fixed |
| Input validation | ⚠️ | Needs enhancement |
| Error handling | ✅ | Typed errors |
| Logging sanitization | ⚠️ | Needs work |
| TLS enforcement | ⚠️ | Default only |
| Rate limiting | ❌ | Not implemented |
| Secrets in env only | ✅ | .env pattern |

### Solana Client Security Checklist

| Check | Status | Notes |
|-------|--------|-------|
| Keypair protection | ⚠️ | Plaintext JSON |
| Transaction signing | ✅ | Proper flow |
| MEV protection | ✅ | Jito bundles |
| Slippage limits | ⚠️ | Needs bounds |
| Amount limits | ❌ | Not implemented |
| RPC TLS | ✅ | HTTPS default |
| Quote validation | ⚠️ | Trusts Jupiter |
| Blockhash handling | ✅ | Fresh per tx |

---

## Recommended Scanners

### For This Stack

1. **npm audit** - Dependency vulnerabilities
2. **ESLint + security plugin** - Static analysis
3. **TruffleHog** - Secrets scanning
4. **Custom validation tests** - Config/input validation

### Not Needed

- Slither/Mythril (no Solidity)
- Anchor lint (no Anchor program)
- ZAP/DAST (no web endpoints)
