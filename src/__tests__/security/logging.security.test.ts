/**
 * Security Regression Tests: Logging Safety
 * Addresses: SEC-006, SEC-011
 */

describe('Logging Security Tests', () => {
  describe('SEC-006: Log Injection Prevention', () => {
    function sanitizeForLog(value: string): string {
      return value
        .replace(/[\r\n]/g, ' ') // Remove newlines
        // eslint-disable-next-line no-control-regex
        .replace(/[\x00-\x1F\x7F]/g, ''); // Remove control characters
    }

    it('should remove newlines from logged strings', () => {
      const malicious = 'normal text\nINJECTED LOG LINE';
      const sanitized = sanitizeForLog(malicious);

      expect(sanitized).not.toContain('\n');
      expect(sanitized).toBe('normal text INJECTED LOG LINE');
    });

    it('should remove carriage returns from logged strings', () => {
      const malicious = 'text\roverwritten';
      const sanitized = sanitizeForLog(malicious);

      expect(sanitized).not.toContain('\r');
      expect(sanitized).toBe('text overwritten');
    });

    it('should remove CRLF from logged strings', () => {
      const malicious = 'line1\r\nline2\r\nline3';
      const sanitized = sanitizeForLog(malicious);

      expect(sanitized).not.toContain('\r\n');
      expect(sanitized).toBe('line1  line2  line3');
    });

    it('should remove null bytes', () => {
      const malicious = 'text\x00hidden';
      const sanitized = sanitizeForLog(malicious);

      expect(sanitized).not.toContain('\x00');
      expect(sanitized).toBe('texthidden');
    });

    it('should remove other control characters', () => {
      const malicious = 'text\x07bell\x08backspace';
      const sanitized = sanitizeForLog(malicious);

      expect(sanitized).toBe('textbellbackspace');
    });

    it('should preserve normal text and spaces', () => {
      const normal = 'This is a normal log message with spaces.';
      const sanitized = sanitizeForLog(normal);

      expect(sanitized).toBe(normal);
    });

    it('should handle empty strings', () => {
      expect(sanitizeForLog('')).toBe('');
    });

    it('should handle unicode characters correctly', () => {
      const unicode = 'Price: 100 SOL 🚀';
      const sanitized = sanitizeForLog(unicode);

      expect(sanitized).toBe(unicode);
    });
  });

  describe('SEC-011: Error Message Sanitization', () => {
    function sanitizeError(error: Error): string {
      const message = error.message;
      // Remove absolute paths
      return message.replace(/\/[^\s]+\/([^/\s]+)/g, '[PATH]/$1');
    }

    it('should hide absolute file paths in error messages', () => {
      const error = new Error('Keypair not found: /home/user/secrets/wallet.json');
      const sanitized = sanitizeError(error);

      expect(sanitized).not.toContain('/home/user/secrets');
      expect(sanitized).toContain('[PATH]/wallet.json');
    });

    it('should preserve error message content', () => {
      const error = new Error('Configuration validation failed');
      const sanitized = sanitizeError(error);

      expect(sanitized).toBe('Configuration validation failed');
    });

    it('should handle multiple paths in one message', () => {
      const error = new Error('Cannot read /path/to/file.json, also /other/path/config.ts');
      const sanitized = sanitizeError(error);

      expect(sanitized).not.toContain('/path/to');
      expect(sanitized).not.toContain('/other/path');
      expect(sanitized).toContain('[PATH]/file.json');
      expect(sanitized).toContain('[PATH]/config.ts');
    });
  });

  describe('Sensitive Data Patterns', () => {
    function containsSensitivePattern(text: string): boolean {
      const patterns = [
        /sk_live_[a-zA-Z0-9]+/i, // Stripe live key
        /sk_test_[a-zA-Z0-9]+/i, // Stripe test key
        /AKIA[0-9A-Z]{16}/i, // AWS Access Key
        /ghp_[a-zA-Z0-9]{36}/i, // GitHub PAT
        /-----BEGIN.*PRIVATE KEY-----/i, // Private key header
      ];

      return patterns.some(pattern => pattern.test(text));
    }

    it('should detect Stripe live keys', () => {
      expect(containsSensitivePattern('sk_live_1234567890abcdef')).toBe(true);
    });

    it('should detect AWS access keys', () => {
      expect(containsSensitivePattern('AKIAIOSFODNN7EXAMPLE')).toBe(true);
    });

    it('should detect GitHub PATs', () => {
      expect(containsSensitivePattern('ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')).toBe(true);
    });

    it('should detect private key headers', () => {
      expect(containsSensitivePattern('-----BEGIN RSA PRIVATE KEY-----')).toBe(true);
    });

    it('should not flag normal text', () => {
      expect(containsSensitivePattern('This is a normal log message')).toBe(false);
      expect(containsSensitivePattern('Transaction signature: abc123')).toBe(false);
    });
  });
});
