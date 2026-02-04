/**
 * Secure HTTP Client
 * Addresses: SEC-004 (No TLS Certificate Verification)
 */

import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import https from 'https';

export interface SecureClientConfig {
  /** Base URL for all requests */
  baseURL?: string;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Minimum TLS version (default: TLSv1.2) */
  minTLSVersion?: 'TLSv1.2' | 'TLSv1.3';
  /** Whether to reject unauthorized certificates (default: true) */
  rejectUnauthorized?: boolean;
}

/**
 * Create a secure HTTP client with enforced TLS settings
 */
export function createSecureClient(config: SecureClientConfig = {}): AxiosInstance {
  const {
    baseURL,
    timeout = 30000,
    minTLSVersion = 'TLSv1.2',
    rejectUnauthorized = true,
  } = config;

  const httpsAgent = new https.Agent({
    rejectUnauthorized,
    minVersion: minTLSVersion,
    // Enable keep-alive for connection reuse
    keepAlive: true,
    keepAliveMsecs: 30000,
  });

  const client = axios.create({
    baseURL,
    timeout,
    httpsAgent,
    // Validate status for 2xx only
    validateStatus: (status) => status >= 200 && status < 300,
  });

  // Add request interceptor for logging
  client.interceptors.request.use(
    (config) => {
      // Ensure HTTPS for production
      if (config.url && !config.url.startsWith('https://') && !config.baseURL?.startsWith('https://')) {
        // Allow localhost and internal URLs
        const isLocalOrInternal =
          config.url.includes('localhost') ||
          config.url.includes('127.0.0.1') ||
          config.url.startsWith('http://redis');

        if (!isLocalOrInternal && process.env.NODE_ENV === 'production') {
          throw new Error('HTTPS required for external requests in production');
        }
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  // Add response interceptor for error handling
  client.interceptors.response.use(
    (response) => response,
    (error) => {
      // Sanitize error to avoid leaking sensitive info
      if (error.config) {
        // Remove auth headers from error
        delete error.config.headers?.Authorization;
        delete error.config.headers?.['x-api-key'];
      }
      return Promise.reject(error);
    }
  );

  return client;
}

/**
 * Pre-configured secure clients for common APIs
 */
export const secureClients = {
  /**
   * Jupiter API client
   */
  jupiter: createSecureClient({
    baseURL: 'https://quote-api.jup.ag/v6',
    timeout: 30000,
  }),

  /**
   * Jito Block Engine client
   */
  jito: createSecureClient({
    timeout: 60000, // Longer timeout for bundles
  }),

  /**
   * Generic secure client for any HTTPS endpoint
   */
  generic: createSecureClient({
    timeout: 30000,
  }),
};

/**
 * Make a secure GET request
 */
export async function secureGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await secureClients.generic.get<T>(url, config);
  return response.data;
}

/**
 * Make a secure POST request
 */
export async function securePost<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await secureClients.generic.post<T>(url, data, config);
  return response.data;
}
