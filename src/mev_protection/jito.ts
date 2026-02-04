/**
 * Jito MEV Protection Client
 *
 * Sends transactions via Jito block engine to:
 * - Avoid sandwich attacks
 * - Get priority execution
 * - Bundle multiple transactions atomically
 */

import {
  Connection,
  Keypair,
  Transaction,
  VersionedTransaction,
  PublicKey,
  SystemProgram,
} from '@solana/web3.js';
import axios from 'axios';
import bs58 from 'bs58';
import * as fs from 'fs';
import { config } from '../config';
import { logger } from '../utils/logger';

interface JitoBundleResponse {
  jsonrpc: string;
  id: number;
  result: string; // Bundle ID
}

interface JitoBundleStatus {
  bundle_id: string;
  status: 'Invalid' | 'Pending' | 'Failed' | 'Landed';
  landed_slot?: number;
}

export class JitoClient {
  private blockEngineUrl: string;
  private authKeypair: Keypair | null;
  private connection: Connection;

  // Jito tip accounts (mainnet)
  private static TIP_ACCOUNTS = [
    'Cw8CFyM9FkoMi7K7Crf6HNQqf4uEMzpKw6QNghXLvLkY',
    'DttWaMuVvTiduZRnguLF7jNxTgiMBZ1hyAumKUiL2KRL',
    '96gYZGLnJYVFmbjzopPSU6QiEV5fGqZNyN9nmNhvrZU5',
    '3AVi9Tg9Uo68tJfuvoKvqKNWKkC5wPdSSdeBnizKZ6jT',
    'HFqU5x63VTqvQss8hp11i4bVmkdzGZVJbKwBwJTGkQ1E',
    'ADaUMid9yfUytqMBgopwjb2DTLSokTSzL1zt6iGPaS49',
    'ADuUkR4vqLUMWXxW9gh6D6L8pMSawimctcNZ5pGwDcEt',
    'DfXygSm4jCyNCybVYYK6DwvWqjKee8pbDmJGcLWNDXjh',
  ];

  constructor() {
    this.blockEngineUrl = config.jitoBlockEngineUrl;
    this.connection = new Connection(config.solanaRpcUrl, 'confirmed');

    try {
      if (config.jitoAuthKeypair && fs.existsSync(config.jitoAuthKeypair)) {
        this.authKeypair = Keypair.fromSecretKey(
          Buffer.from(JSON.parse(fs.readFileSync(config.jitoAuthKeypair, 'utf-8')))
        );
      } else {
        this.authKeypair = null;
      }
    } catch {
      this.authKeypair = null;
      logger.warn('Jito auth keypair not found, using public endpoint');
    }
  }

  /**
   * Send a bundle of transactions via Jito
   * Transactions in a bundle are executed atomically
   */
  async sendBundle(
    transactions: (Transaction | VersionedTransaction)[],
    payer: Keypair,
    tipLamports: number = 10000 // Default 0.00001 SOL tip
  ): Promise<string> {
    try {
      // Add tip transaction to the bundle
      const tipTx = await this.createTipTransaction(payer, tipLamports);
      const allTxs = [...transactions, tipTx];

      // Serialize transactions
      const serializedTxs = await Promise.all(
        allTxs.map(async (tx) => {
          if (tx instanceof VersionedTransaction) {
            tx.sign([payer]);
            return bs58.encode(tx.serialize());
          } else {
            tx.recentBlockhash = (await this.connection.getLatestBlockhash()).blockhash;
            tx.feePayer = payer.publicKey;
            tx.sign(payer);
            return bs58.encode(tx.serialize());
          }
        })
      );

      // Send bundle
      const response = await axios.post<JitoBundleResponse>(
        `${this.blockEngineUrl}/api/v1/bundles`,
        {
          jsonrpc: '2.0',
          id: 1,
          method: 'sendBundle',
          params: [serializedTxs],
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      const bundleId = response.data.result;
      logger.info({ bundleId }, 'Bundle submitted to Jito');

      // Wait for bundle to land
      const status = await this.waitForBundle(bundleId);

      if (status.status === 'Landed') {
        logger.info({ bundleId, slot: status.landed_slot }, 'Bundle landed');
        return bundleId;
      } else {
        throw new Error(`Bundle failed with status: ${status.status}`);
      }
    } catch (error) {
      logger.error('Jito bundle submission failed:', error);
      throw error;
    }
  }

  /**
   * Send a single transaction with MEV protection
   */
  async sendTransaction(
    transaction: Transaction | VersionedTransaction,
    payer: Keypair,
    tipLamports: number = 10000
  ): Promise<string> {
    return this.sendBundle([transaction], payer, tipLamports);
  }

  /**
   * Create a tip transaction to a random Jito tip account
   */
  private async createTipTransaction(
    payer: Keypair,
    tipLamports: number
  ): Promise<Transaction> {
    const tipAccount = this.getRandomTipAccount();

    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: payer.publicKey,
        toPubkey: new PublicKey(tipAccount),
        lamports: tipLamports,
      })
    );

    return tx;
  }

  /**
   * Get a random Jito tip account for load balancing
   */
  private getRandomTipAccount(): string {
    const index = Math.floor(Math.random() * JitoClient.TIP_ACCOUNTS.length);
    return JitoClient.TIP_ACCOUNTS[index];
  }

  /**
   * Wait for a bundle to be processed
   */
  private async waitForBundle(
    bundleId: string,
    maxRetries: number = 30,
    delayMs: number = 1000
  ): Promise<JitoBundleStatus> {
    for (let i = 0; i < maxRetries; i++) {
      try {
        const response = await axios.post(
          `${this.blockEngineUrl}/api/v1/bundles`,
          {
            jsonrpc: '2.0',
            id: 1,
            method: 'getBundleStatuses',
            params: [[bundleId]],
          }
        );

        const statuses = response.data.result?.value || [];
        if (statuses.length > 0) {
          const status = statuses[0] as JitoBundleStatus;

          if (status.status === 'Landed' || status.status === 'Failed' || status.status === 'Invalid') {
            return status;
          }
        }
      } catch (error) {
        logger.warn({ bundleId, retry: i }, 'Error checking bundle status');
      }

      await new Promise(resolve => setTimeout(resolve, delayMs));
    }

    return { bundle_id: bundleId, status: 'Failed' };
  }

  /**
   * Estimate optimal tip based on recent bundle tips
   */
  async estimateOptimalTip(): Promise<number> {
    // In production, query Jito API for recent tip percentiles
    // For now, return a reasonable default
    return 50000; // 0.00005 SOL
  }
}

/**
 * Anti-Frontrunning Transaction Builder
 * Wraps transactions with Jito MEV protection
 */
export class AntiMEVTransactionBuilder {
  private jito: JitoClient;
  private transactions: (Transaction | VersionedTransaction)[] = [];

  constructor() {
    this.jito = new JitoClient();
  }

  /**
   * Add a transaction to the bundle
   */
  add(tx: Transaction | VersionedTransaction): this {
    this.transactions.push(tx);
    return this;
  }

  /**
   * Execute all transactions atomically with MEV protection
   */
  async execute(payer: Keypair, tipLamports?: number): Promise<string> {
    if (this.transactions.length === 0) {
      throw new Error('No transactions to execute');
    }

    const tip = tipLamports || await this.jito.estimateOptimalTip();
    return this.jito.sendBundle(this.transactions, payer, tip);
  }

  /**
   * Clear all pending transactions
   */
  clear(): this {
    this.transactions = [];
    return this;
  }
}
