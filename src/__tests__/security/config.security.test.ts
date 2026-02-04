/**
 * Security Regression Tests: Configuration Validation
 * Addresses: SEC-003, SEC-012
 */

import { PublicKey } from '@solana/web3.js';

describe('Configuration Security Tests', () => {
  // Store original env
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset modules to get fresh config
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('SEC-003: Config Validation', () => {
    it('should reject missing TOKEN_MINT', () => {
      process.env.TOKEN_MINT = '';

      // Import fresh config
      const { validateConfig } = require('../../config');

      expect(() => validateConfig()).toThrow(/TOKEN_MINT is required/i);
    });

    it('should accept valid TOKEN_MINT', () => {
      // Use a valid Solana public key format
      process.env.TOKEN_MINT = 'So11111111111111111111111111111111111111112';

      const { validateConfig, config } = require('../../config');

      // Should not throw with valid config
      expect(() => validateConfig()).not.toThrow();
      expect(config.tokenMint).toBe('So11111111111111111111111111111111111111112');
    });
  });

  describe('SEC-012: PublicKey Format Validation', () => {
    it('should parse valid public key format', () => {
      const validPubkey = 'So11111111111111111111111111111111111111112';

      expect(() => new PublicKey(validPubkey)).not.toThrow();
    });

    it('should reject invalid public key format', () => {
      const invalidPubkey = 'not-a-valid-pubkey';

      expect(() => new PublicKey(invalidPubkey)).toThrow();
    });

    it('should reject empty public key', () => {
      expect(() => new PublicKey('')).toThrow();
    });

    it('should reject public key with invalid characters', () => {
      const invalidChars = 'So111111111111111111111111111111111111111!';

      expect(() => new PublicKey(invalidChars)).toThrow();
    });
  });

  describe('Numeric Range Validation', () => {
    it('should parse valid spread BPS', () => {
      process.env.MM_SPREAD_BPS = '50';
      process.env.TOKEN_MINT = 'So11111111111111111111111111111111111111112';

      const { config } = require('../../config');

      expect(config.mmSpreadBps).toBe(50);
      expect(config.mmSpreadBps).toBeGreaterThanOrEqual(0);
      expect(config.mmSpreadBps).toBeLessThanOrEqual(1000);
    });

    it('should use default for missing numeric config', () => {
      delete process.env.MM_SPREAD_BPS;
      process.env.TOKEN_MINT = 'So11111111111111111111111111111111111111112';

      const { config } = require('../../config');

      expect(config.mmSpreadBps).toBe(50); // Default value
    });
  });

  describe('URL Format Validation', () => {
    it('should accept valid HTTPS URL', () => {
      const validUrl = 'https://api.mainnet-beta.solana.com';

      expect(() => new URL(validUrl)).not.toThrow();
    });

    it('should reject invalid URL format', () => {
      const invalidUrl = 'not-a-url';

      expect(() => new URL(invalidUrl)).toThrow();
    });
  });
});
