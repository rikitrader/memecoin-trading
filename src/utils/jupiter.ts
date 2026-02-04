/**
 * Jupiter Aggregator Client
 * For getting best swap routes and executing trades
 */

import axios from 'axios';
import { PublicKey, Transaction, VersionedTransaction } from '@solana/web3.js';
import { logger } from './logger';

const JUPITER_API_URL = 'https://quote-api.jup.ag/v6';

interface QuoteRequest {
  inputMint: string;
  outputMint: string;
  amount: number;
  slippageBps: number;
  onlyDirectRoutes?: boolean;
  asLegacyTransaction?: boolean;
}

interface QuoteResponse {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  platformFee?: {
    amount: string;
    feeBps: number;
  };
  priceImpactPct: string;
  routePlan: RoutePlan[];
  contextSlot?: number;
  timeTaken?: number;
}

interface RoutePlan {
  swapInfo: {
    ammKey: string;
    label: string;
    inputMint: string;
    outputMint: string;
    inAmount: string;
    outAmount: string;
    feeAmount: string;
    feeMint: string;
  };
  percent: number;
}

interface SwapRequest {
  quoteResponse: QuoteResponse;
  userPublicKey: string;
  wrapAndUnwrapSol?: boolean;
  useSharedAccounts?: boolean;
  feeAccount?: string;
  computeUnitPriceMicroLamports?: number;
  asLegacyTransaction?: boolean;
  useTokenLedger?: boolean;
  destinationTokenAccount?: string;
  dynamicComputeUnitLimit?: boolean;
  skipUserAccountsRpcCalls?: boolean;
}

interface SwapResponse {
  swapTransaction: string; // Base64 encoded transaction
  lastValidBlockHeight: number;
  prioritizationFeeLamports?: number;
}

export class JupiterClient {
  private apiUrl: string;

  constructor(apiUrl: string = JUPITER_API_URL) {
    this.apiUrl = apiUrl;
  }

  /**
   * Get a quote for a swap
   */
  async getQuote(request: QuoteRequest): Promise<QuoteResponse | null> {
    try {
      const params = new URLSearchParams({
        inputMint: request.inputMint,
        outputMint: request.outputMint,
        amount: request.amount.toString(),
        slippageBps: request.slippageBps.toString(),
      });

      if (request.onlyDirectRoutes) {
        params.append('onlyDirectRoutes', 'true');
      }

      if (request.asLegacyTransaction) {
        params.append('asLegacyTransaction', 'true');
      }

      const response = await axios.get<QuoteResponse>(
        `${this.apiUrl}/quote?${params.toString()}`
      );

      logger.debug({
        inputMint: request.inputMint,
        outputMint: request.outputMint,
        inAmount: response.data.inAmount,
        outAmount: response.data.outAmount,
        priceImpact: response.data.priceImpactPct,
      }, 'Jupiter quote received');

      return response.data;
    } catch (error) {
      logger.error('Failed to get Jupiter quote:', error);
      return null;
    }
  }

  /**
   * Get swap transaction from quote
   */
  async getSwapTransaction(
    quote: QuoteResponse,
    userPublicKey: PublicKey,
    options: Partial<SwapRequest> = {}
  ): Promise<VersionedTransaction | null> {
    try {
      const response = await axios.post<SwapResponse>(
        `${this.apiUrl}/swap`,
        {
          quoteResponse: quote,
          userPublicKey: userPublicKey.toString(),
          wrapAndUnwrapSol: options.wrapAndUnwrapSol ?? true,
          useSharedAccounts: options.useSharedAccounts ?? true,
          dynamicComputeUnitLimit: options.dynamicComputeUnitLimit ?? true,
          ...options,
        }
      );

      const swapTransactionBuf = Buffer.from(response.data.swapTransaction, 'base64');
      const transaction = VersionedTransaction.deserialize(swapTransactionBuf);

      logger.debug('Swap transaction created');

      return transaction;
    } catch (error) {
      logger.error('Failed to get swap transaction:', error);
      return null;
    }
  }

  /**
   * Get token price in terms of another token
   */
  async getPrice(
    inputMint: string,
    outputMint: string,
    amount: number = 1_000_000_000 // 1 token with 9 decimals
  ): Promise<number | null> {
    const quote = await this.getQuote({
      inputMint,
      outputMint,
      amount,
      slippageBps: 50,
    });

    if (!quote) return null;

    return parseFloat(quote.outAmount) / parseFloat(quote.inAmount);
  }

  /**
   * Get best route for a swap
   */
  async getBestRoute(
    inputMint: string,
    outputMint: string,
    amount: number,
    slippageBps: number = 50
  ): Promise<RoutePlan[] | null> {
    const quote = await this.getQuote({
      inputMint,
      outputMint,
      amount,
      slippageBps,
    });

    return quote?.routePlan || null;
  }

  /**
   * Calculate price impact for a given trade size
   */
  async getPriceImpact(
    inputMint: string,
    outputMint: string,
    amount: number
  ): Promise<number | null> {
    const quote = await this.getQuote({
      inputMint,
      outputMint,
      amount,
      slippageBps: 50,
    });

    if (!quote) return null;

    return parseFloat(quote.priceImpactPct);
  }
}

export default JupiterClient;
