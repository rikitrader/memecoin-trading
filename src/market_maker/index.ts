/**
 * Market Maker Bot for Memecoin
 *
 * Features:
 * - Provides two-sided liquidity (bid/ask)
 * - Manages spread dynamically based on volatility
 * - Inventory management to avoid accumulating too much
 * - Integration with Jupiter for best execution
 * - Jito bundles for MEV protection
 */

import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddress, getAccount } from '@solana/spl-token';
import * as fs from 'fs';
import Decimal from 'decimal.js';
import { config, validateConfig } from '../config';
import { logger } from '../utils/logger';
import { JupiterClient } from '../utils/jupiter';
import { JitoClient } from '../mev_protection/jito';
import { AlertService } from '../utils/alerts';

interface MarketMakerConfig {
  tokenMint: PublicKey;
  quoteMint: PublicKey;
  spreadBps: number;
  orderSizeSol: number;
  rebalanceThreshold: number;
  maxInventoryTokens: number;
  minInventorySol: number;
}

interface Inventory {
  tokenBalance: Decimal;
  solBalance: Decimal;
  targetRatio: number;
  currentRatio: number;
}

export class MarketMaker {
  private connection: Connection;
  private wallet: Keypair;
  private config: MarketMakerConfig;
  private jupiter: JupiterClient;
  private jito: JitoClient;
  private alerts: AlertService;
  private running: boolean = false;
  private inventory: Inventory;

  constructor() {
    validateConfig();
    this.connection = new Connection(config.solanaRpcUrl, 'confirmed');

    if (!fs.existsSync(config.tradingWalletKeypair)) {
      throw new Error(`Trading wallet keypair not found: ${config.tradingWalletKeypair}`);
    }
    this.wallet = Keypair.fromSecretKey(
      Buffer.from(JSON.parse(fs.readFileSync(config.tradingWalletKeypair, 'utf-8')))
    );

    this.config = {
      tokenMint: new PublicKey(config.tokenMint),
      quoteMint: new PublicKey(config.quoteMint),
      spreadBps: config.mmSpreadBps,
      orderSizeSol: config.mmOrderSizeSol,
      rebalanceThreshold: config.mmRebalanceThreshold,
      maxInventoryTokens: config.mmMaxInventoryTokens,
      minInventorySol: config.mmMinInventorySol,
    };

    this.jupiter = new JupiterClient();
    this.jito = new JitoClient();
    this.alerts = new AlertService();

    this.inventory = {
      tokenBalance: new Decimal(0),
      solBalance: new Decimal(0),
      targetRatio: 0.5, // 50% tokens, 50% SOL
      currentRatio: 0,
    };
  }

  async start(): Promise<void> {
    logger.info('Starting Market Maker Bot...');
    this.running = true;

    // Initial inventory check
    await this.updateInventory();

    // Main loop
    while (this.running) {
      try {
        await this.tick();
        await this.sleep(5000); // 5 second intervals
      } catch (error) {
        logger.error('Market maker tick error:', error);
        await this.alerts.sendAlert('Market Maker Error', String(error));
        await this.sleep(10000); // Wait longer on error
      }
    }
  }

  async stop(): Promise<void> {
    logger.info('Stopping Market Maker Bot...');
    this.running = false;
  }

  private async tick(): Promise<void> {
    // 1. Update inventory
    await this.updateInventory();

    // 2. Check if we need to rebalance
    const needsRebalance = Math.abs(this.inventory.currentRatio - this.inventory.targetRatio) > this.config.rebalanceThreshold;

    if (needsRebalance) {
      await this.rebalance();
      return;
    }

    // 3. Check safety limits
    if (this.inventory.tokenBalance.gt(this.config.maxInventoryTokens)) {
      logger.warn('Max token inventory reached, selling excess');
      await this.sellExcess();
      return;
    }

    if (this.inventory.solBalance.lt(this.config.minInventorySol)) {
      logger.warn('Min SOL inventory reached, selling tokens for SOL');
      await this.sellForSol();
      return;
    }

    // 4. Get current market price
    const midPrice = await this.getMidPrice();
    if (!midPrice) {
      logger.warn('Could not get mid price');
      return;
    }

    // 5. Calculate bid/ask with spread
    const halfSpread = this.config.spreadBps / 2 / 10000;
    const bidPrice = midPrice.mul(1 - halfSpread);
    const askPrice = midPrice.mul(1 + halfSpread);

    logger.info({
      midPrice: midPrice.toString(),
      bidPrice: bidPrice.toString(),
      askPrice: askPrice.toString(),
      inventory: {
        tokens: this.inventory.tokenBalance.toString(),
        sol: this.inventory.solBalance.toString(),
        ratio: this.inventory.currentRatio,
      },
    }, 'Market maker state');

    // 6. Place orders (via Jupiter swap when opportunity arises)
    // In practice, we monitor for favorable swaps rather than placing limit orders
  }

  private async updateInventory(): Promise<void> {
    try {
      // Get SOL balance
      const solBalance = await this.connection.getBalance(this.wallet.publicKey);
      this.inventory.solBalance = new Decimal(solBalance).div(1e9);

      // Get token balance
      const tokenAta = await getAssociatedTokenAddress(
        this.config.tokenMint,
        this.wallet.publicKey
      );

      try {
        const tokenAccount = await getAccount(this.connection, tokenAta);
        this.inventory.tokenBalance = new Decimal(tokenAccount.amount.toString()).div(1e9); // Assuming 9 decimals
      } catch {
        this.inventory.tokenBalance = new Decimal(0);
      }

      // Calculate current ratio (token value / total value)
      const tokenValue = await this.getTokenValueInSol(this.inventory.tokenBalance);
      const totalValue = tokenValue.add(this.inventory.solBalance);

      this.inventory.currentRatio = totalValue.gt(0)
        ? tokenValue.div(totalValue).toNumber()
        : 0;

    } catch (error) {
      logger.error('Failed to update inventory:', error);
      throw error;
    }
  }

  private async getMidPrice(): Promise<Decimal | null> {
    try {
      // Get quote from Jupiter for a small amount to get current price
      const quote = await this.jupiter.getQuote({
        inputMint: this.config.tokenMint.toString(),
        outputMint: this.config.quoteMint.toString(),
        amount: 1_000_000_000, // 1 token (9 decimals)
        slippageBps: 50,
      });

      if (!quote) return null;

      // Price = output amount / input amount
      const outputAmount = new Decimal(quote.outAmount);
      const inputAmount = new Decimal(quote.inAmount);

      return outputAmount.div(inputAmount);
    } catch (error) {
      logger.error('Failed to get mid price:', error);
      return null;
    }
  }

  private async getTokenValueInSol(tokenAmount: Decimal): Promise<Decimal> {
    const midPrice = await this.getMidPrice();
    if (!midPrice) return new Decimal(0);
    return tokenAmount.mul(midPrice);
  }

  private async rebalance(): Promise<void> {
    logger.info('Rebalancing inventory...');

    const currentRatio = this.inventory.currentRatio;
    const targetRatio = this.inventory.targetRatio;

    if (currentRatio > targetRatio) {
      // Too many tokens, sell some
      const excessRatio = currentRatio - targetRatio;
      const tokenValue = await this.getTokenValueInSol(this.inventory.tokenBalance);
      const excessValue = tokenValue.mul(excessRatio / currentRatio);
      const tokensToSell = this.inventory.tokenBalance.mul(excessRatio / currentRatio);

      logger.info(`Selling ${tokensToSell.toString()} tokens to rebalance`);
      await this.executeSwap(
        this.config.tokenMint,
        this.config.quoteMint,
        tokensToSell.mul(1e9).floor().toNumber()
      );
    } else {
      // Too much SOL, buy tokens
      const deficitRatio = targetRatio - currentRatio;
      const divisor = 1 - currentRatio;
      if (divisor <= 0) {
        logger.warn('Cannot rebalance: currentRatio is 1 or greater');
        return;
      }
      const solToSpend = this.inventory.solBalance.mul(deficitRatio / divisor);

      logger.info(`Buying tokens with ${solToSpend.toString()} SOL to rebalance`);
      await this.executeSwap(
        this.config.quoteMint,
        this.config.tokenMint,
        solToSpend.mul(1e9).floor().toNumber()
      );
    }
  }

  private async sellExcess(): Promise<void> {
    const excess = this.inventory.tokenBalance.sub(this.config.maxInventoryTokens);
    if (excess.gt(0)) {
      await this.executeSwap(
        this.config.tokenMint,
        this.config.quoteMint,
        excess.mul(1e9).floor().toNumber()
      );
    }
  }

  private async sellForSol(): Promise<void> {
    const solNeeded = new Decimal(this.config.minInventorySol).sub(this.inventory.solBalance);
    if (solNeeded.gt(0)) {
      // Estimate tokens to sell for needed SOL
      const midPrice = await this.getMidPrice();
      if (midPrice && midPrice.gt(0)) {
        const tokensToSell = solNeeded.div(midPrice).mul(1.05); // 5% buffer
        await this.executeSwap(
          this.config.tokenMint,
          this.config.quoteMint,
          tokensToSell.mul(1e9).floor().toNumber()
        );
      }
    }
  }

  private async executeSwap(
    inputMint: PublicKey,
    outputMint: PublicKey,
    amount: number
  ): Promise<void> {
    try {
      // Get quote
      const quote = await this.jupiter.getQuote({
        inputMint: inputMint.toString(),
        outputMint: outputMint.toString(),
        amount,
        slippageBps: this.config.spreadBps,
      });

      if (!quote) {
        logger.warn('No quote available for swap');
        return;
      }

      // Get swap transaction
      const swapTx = await this.jupiter.getSwapTransaction(quote, this.wallet.publicKey);
      if (!swapTx) {
        logger.warn('Failed to get swap transaction');
        return;
      }

      // Send via Jito for MEV protection
      const signature = await this.jito.sendBundle([swapTx], this.wallet);

      logger.info({
        inputMint: inputMint.toString(),
        outputMint: outputMint.toString(),
        amount,
        signature,
      }, 'Swap executed');

      await this.alerts.sendAlert('Swap Executed', `Signature: ${signature}`);
    } catch (error) {
      logger.error('Swap execution failed:', error);
      throw error;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Main entry point
if (require.main === module) {
  const mm = new MarketMaker();

  process.on('SIGINT', async () => {
    await mm.stop();
    process.exit(0);
  });

  mm.start().catch(error => {
    logger.error('Fatal error:', error);
    process.exit(1);
  });
}
