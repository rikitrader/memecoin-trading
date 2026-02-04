/**
 * Secure Keystore Utilities
 * Addresses: SEC-002 (Private Key Encryption)
 */

import * as crypto from 'crypto';
import * as fs from 'fs';
import { logger } from './logger';

interface EncryptedKeystore {
  version: 1;
  ciphertext: string;
  iv: string;
  salt: string;
  authTag: string;
  algorithm: 'aes-256-gcm';
}

/**
 * Load a keypair from file, supporting both encrypted and plaintext formats
 * @param path Path to the keypair file
 * @param password Password for encrypted keystores (optional for plaintext)
 * @returns Uint8Array of the secret key
 */
export function loadKeypair(path: string, password?: string): Uint8Array {
  if (!fs.existsSync(path)) {
    throw new Error(`Keypair file not found: [REDACTED]`);
  }

  const content = fs.readFileSync(path, 'utf-8');
  let data: unknown;

  try {
    data = JSON.parse(content);
  } catch {
    throw new Error('Invalid keypair file format: not valid JSON');
  }

  // Check if encrypted format
  if (isEncryptedKeystore(data)) {
    if (!password) {
      throw new Error('Password required for encrypted keystore');
    }
    logger.debug('Loading encrypted keystore');
    return decryptKeystore(data, password);
  }

  // Legacy plaintext format (array of numbers)
  if (Array.isArray(data)) {
    logger.warn('Loading plaintext keystore - consider encrypting for production');
    return Uint8Array.from(data as number[]);
  }

  throw new Error('Unknown keypair file format');
}

/**
 * Check if data is an encrypted keystore
 */
function isEncryptedKeystore(data: unknown): data is EncryptedKeystore {
  if (typeof data !== 'object' || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    obj.version === 1 &&
    typeof obj.ciphertext === 'string' &&
    typeof obj.iv === 'string' &&
    typeof obj.salt === 'string' &&
    typeof obj.authTag === 'string' &&
    obj.algorithm === 'aes-256-gcm'
  );
}

/**
 * Decrypt an encrypted keystore
 */
function decryptKeystore(keystore: EncryptedKeystore, password: string): Uint8Array {
  const salt = Buffer.from(keystore.salt, 'hex');
  const iv = Buffer.from(keystore.iv, 'hex');
  const authTag = Buffer.from(keystore.authTag, 'hex');
  const ciphertext = Buffer.from(keystore.ciphertext, 'hex');

  // Derive key using scrypt
  const key = crypto.scryptSync(password, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
  });

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  try {
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    return Uint8Array.from(decrypted);
  } catch {
    throw new Error('Failed to decrypt keystore: invalid password or corrupted file');
  }
}

/**
 * Encrypt a keypair and save to file
 * @param secretKey The secret key bytes to encrypt
 * @param password Password for encryption
 * @param outputPath Path to save the encrypted keystore
 */
export function encryptAndSaveKeypair(
  secretKey: Uint8Array,
  password: string,
  outputPath: string
): void {
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters');
  }

  const salt = crypto.randomBytes(32);
  const iv = crypto.randomBytes(16);

  // Derive key using scrypt
  const key = crypto.scryptSync(password, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
  });

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const encrypted = Buffer.concat([
    cipher.update(Buffer.from(secretKey)),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  const keystore: EncryptedKeystore = {
    version: 1,
    algorithm: 'aes-256-gcm',
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('hex'),
  };

  fs.writeFileSync(outputPath, JSON.stringify(keystore, null, 2), {
    mode: 0o600, // Owner read/write only
  });

  logger.info('Encrypted keystore saved');
}

/**
 * Securely clear a buffer from memory
 * Note: JavaScript doesn't guarantee memory clearing, but this helps
 */
export function clearBuffer(buffer: Uint8Array): void {
  crypto.randomFillSync(buffer);
  buffer.fill(0);
}
