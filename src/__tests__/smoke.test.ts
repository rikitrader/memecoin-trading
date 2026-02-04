/**
 * Smoke Tests for Trading Infrastructure
 * Verifies all modules can be imported and basic initialization works
 */

import { JupiterClient } from '../utils/jupiter';
import { AlertService } from '../utils/alerts';
import { logger } from '../utils/logger';
import { config, validateConfig } from '../config';

describe('Trading Infrastructure Smoke Tests', () => {
  describe('Config Module', () => {
    it('should export config object', () => {
      expect(config).toBeDefined();
      expect(typeof config).toBe('object');
    });

    it('should have validateConfig function', () => {
      expect(typeof validateConfig).toBe('function');
    });
  });

  describe('Logger Module', () => {
    it('should export logger with standard methods', () => {
      expect(logger).toBeDefined();
      expect(typeof logger.info).toBe('function');
      expect(typeof logger.warn).toBe('function');
      expect(typeof logger.error).toBe('function');
      expect(typeof logger.debug).toBe('function');
    });
  });

  describe('JupiterClient', () => {
    it('should instantiate without errors', () => {
      const jupiter = new JupiterClient();
      expect(jupiter).toBeDefined();
    });

    it('should have getQuote method', () => {
      const jupiter = new JupiterClient();
      expect(typeof jupiter.getQuote).toBe('function');
    });

    it('should have getSwapTransaction method', () => {
      const jupiter = new JupiterClient();
      expect(typeof jupiter.getSwapTransaction).toBe('function');
    });

    it('should have getPrice method', () => {
      const jupiter = new JupiterClient();
      expect(typeof jupiter.getPrice).toBe('function');
    });
  });

  describe('AlertService', () => {
    it('should instantiate without errors', () => {
      const alerts = new AlertService();
      expect(alerts).toBeDefined();
    });

    it('should have sendAlert method', () => {
      const alerts = new AlertService();
      expect(typeof alerts.sendAlert).toBe('function');
    });

    it('should have sendCriticalAlert method', () => {
      const alerts = new AlertService();
      expect(typeof alerts.sendCriticalAlert).toBe('function');
    });
  });

  describe('Module Exports', () => {
    it('should export all modules from index', async () => {
      const exports = await import('../index');

      // Core bots (these require wallet files, so just check they're exported)
      expect(exports.MarketMaker).toBeDefined();
      expect(exports.LPManager).toBeDefined();
      expect(exports.SafeguardSystem).toBeDefined();

      // MEV protection
      expect(exports.JitoClient).toBeDefined();
      expect(exports.AntiMEVTransactionBuilder).toBeDefined();

      // Utilities
      expect(exports.JupiterClient).toBeDefined();
      expect(exports.AlertService).toBeDefined();
      expect(exports.logger).toBeDefined();

      // Config
      expect(exports.config).toBeDefined();
      expect(exports.validateConfig).toBeDefined();
    });
  });
});
