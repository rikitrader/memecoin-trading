# Security Test Plan

## Overview

This document defines the security testing strategy for the Trading Infrastructure, including unit tests, integration tests, and regression tests for all identified vulnerabilities.

---

## Test Categories

### 1. Configuration Security Tests

| Test ID | Description | Finding |
|---------|-------------|---------|
| TST-CFG-001 | Reject missing required config values | SEC-003 |
| TST-CFG-002 | Reject invalid public key format | SEC-012 |
| TST-CFG-003 | Reject invalid URL formats | SEC-003 |
| TST-CFG-004 | Reject out-of-range numeric values | SEC-003 |
| TST-CFG-005 | Reject missing keypair file | SEC-002 |

### 2. Input Validation Tests

| Test ID | Description | Finding |
|---------|-------------|---------|
| TST-VAL-001 | Reject negative slippage values | SEC-007 |
| TST-VAL-002 | Reject excessive slippage (>5%) | SEC-007 |
| TST-VAL-003 | Reject transactions over per-tx limit | SEC-008 |
| TST-VAL-004 | Reject transactions over daily limit | SEC-008 |

### 3. Cryptographic Security Tests

| Test ID | Description | Finding |
|---------|-------------|---------|
| TST-CRY-001 | Load encrypted keystore correctly | SEC-002 |
| TST-CRY-002 | Reject wrong password for keystore | SEC-002 |
| TST-CRY-003 | Load legacy plaintext keystore | SEC-002 |

### 4. API Security Tests

| Test ID | Description | Finding |
|---------|-------------|---------|
| TST-API-001 | Rate limiter blocks excessive requests | SEC-005 |
| TST-API-002 | HTTPS required for external calls | SEC-004 |

### 5. Logging Security Tests

| Test ID | Description | Finding |
|---------|-------------|---------|
| TST-LOG-001 | Sanitize newlines from logged data | SEC-006 |
| TST-LOG-002 | Sanitize control characters | SEC-006 |
| TST-LOG-003 | Error messages don't expose paths | SEC-011 |

---

## Test Implementation

### Location
```
src/__tests__/
├── smoke.test.ts          # Existing smoke tests
├── security/
│   ├── config.security.test.ts
│   ├── validation.security.test.ts
│   ├── limits.security.test.ts
│   └── logging.security.test.ts
```

### Test Framework
- Jest with ts-jest
- Coverage target: 80% for security-related code

---

## Test Execution

### Run All Security Tests
```bash
npm test -- --testPathPattern=security
```

### Run with Coverage
```bash
npm test -- --coverage --testPathPattern=security
```

### CI Integration
Security tests run on every PR and block merge if any fail.

---

## Regression Test Requirements

Each security fix MUST include:
1. Unit test proving the vulnerability is fixed
2. Test that ensures the fix doesn't break normal operation
3. Documentation in test file explaining the security context

---

## Test Data Guidelines

### Safe Test Data Only
- Use synthetic/mock addresses
- Use test keypairs (never real keys)
- Use obviously fake tokens/amounts
- No actual exploit payloads

### Example Safe Test Patterns
```typescript
// Good: Invalid format test
const invalidPubkey = 'not-a-valid-pubkey';

// Good: Boundary test
const maxSlippage = 501; // Just over limit

// Good: Mock data
const mockKeypair = Keypair.generate(); // Fresh test keypair
```

---

## Acceptance Criteria

### Before Merge
- [ ] All security tests pass
- [ ] No High/Critical findings in npm audit
- [ ] Code coverage >= 80% for security modules
- [ ] Manual review of test coverage for each finding

### Before Production
- [ ] Full security test suite passes
- [ ] Integration tests with testnet pass
- [ ] Configuration validation tested with production-like env
