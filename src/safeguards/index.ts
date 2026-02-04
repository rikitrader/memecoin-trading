/**
 * Memecoin Safeguards System
 *
 * Real-time monitoring and automatic protection:
 * - Whale detection (large transfers)
 * - Sandwich attack detection
 * - Price manipulation detection
 * - Volume anomaly detection
 * - Auto-pause triggering
 * - Front-runner detection
 */

import { Connection, PublicKey } from '@solana/web3.js';
import Decimal from 'decimal.js';
import { config } from '../config';
import { logger } from '../utils/logger';
import { AlertService, AlertLevel } from '../utils/alerts';

interface TransactionEvent {
  signature: string;
  slot: number;
  timestamp: number;
  type: 'buy' | 'sell' | 'transfer';
  from: string;
  to: string;
  amount: Decimal;
  priceImpact?: Decimal;
}

interface PriceSnapshot {
  timestamp: number;
  price: Decimal;
  volume: Decimal;
}

interface AnomalyReport {
  type: 'whale' | 'sandwich' | 'pump_dump' | 'wash_trade' | 'frontrun' | 'price_manipulation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  evidence: Record<string, any>;
  recommendedAction: 'monitor' | 'alert' | 'pause';
}

export class SafeguardSystem {
  private connection: Connection;
  private tokenMint: PublicKey;
  private alerts: AlertService;
  private running: boolean = false;

  // Configuration
  private whaleThresholdPercent: number;
  private priceDropTriggerPercent: number;
  private volumeSpikeMultiplier: number;
  private autoPauseEnabled: boolean;

  // State
  private recentTransactions: TransactionEvent[] = [];
  private priceHistory: PriceSnapshot[] = [];
  private totalSupply: Decimal = new Decimal(1_000_000_000);
  private knownWhales: Set<string> = new Set();
  private suspiciousAddresses: Map<string, number> = new Map();

  // Sliding windows
  private readonly PRICE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
  private readonly TX_WINDOW_MS = 60 * 1000; // 1 minute
  private readonly VOLUME_BASELINE_WINDOW_MS = 60 * 60 * 1000; // 1 hour

  constructor() {
    this.connection = new Connection(config.solanaRpcUrl, 'confirmed');
    this.tokenMint = new PublicKey(config.tokenMint);
    this.alerts = new AlertService();

    this.whaleThresholdPercent = config.safeguardWhaleThresholdPercent;
    this.priceDropTriggerPercent = config.safeguardPriceDropTriggerPercent;
    this.volumeSpikeMultiplier = config.safeguardVolumeSpikeMultiplier;
    this.autoPauseEnabled = config.safeguardAutoPauseEnabled;
  }

  async start(): Promise<void> {
    logger.info('Starting Safeguard System...');
    this.running = true;

    // Subscribe to token transactions
    await this.subscribeToTransactions();

    // Main monitoring loop
    while (this.running) {
      try {
        await this.tick();
        await this.sleep(5000); // Check every 5 seconds
      } catch (error) {
        logger.error('Safeguard tick error:', error);
        await this.sleep(10000);
      }
    }
  }

  async stop(): Promise<void> {
    logger.info('Stopping Safeguard System...');
    this.running = false;
  }

  private async subscribeToTransactions(): Promise<void> {
    // Subscribe to token account changes
    this.connection.onLogs(
      this.tokenMint,
      async (logs) => {
        try {
          await this.processTransactionLogs(logs);
        } catch (error) {
          logger.error('Error processing logs:', error);
        }
      },
      'confirmed'
    );

    logger.info('Subscribed to token transactions');
  }

  private async processTransactionLogs(logs: any): Promise<void> {
    // Parse transaction and extract relevant data
    // This is simplified - production would parse actual instruction data
    const event: TransactionEvent = {
      signature: logs.signature,
      slot: logs.slot || 0,
      timestamp: Date.now(),
      type: 'transfer', // Would be determined from instruction
      from: '',
      to: '',
      amount: new Decimal(0),
    };

    this.recentTransactions.push(event);
    this.cleanupOldData();
  }

  private async tick(): Promise<void> {
    // 1. Check for whale activity
    const whaleAnomaly = this.detectWhaleActivity();
    if (whaleAnomaly) {
      await this.handleAnomaly(whaleAnomaly);
    }

    // 2. Check for price manipulation
    const priceAnomaly = this.detectPriceManipulation();
    if (priceAnomaly) {
      await this.handleAnomaly(priceAnomaly);
    }

    // 3. Check for sandwich attacks
    const sandwichAnomaly = this.detectSandwichAttacks();
    if (sandwichAnomaly) {
      await this.handleAnomaly(sandwichAnomaly);
    }

    // 4. Check for wash trading
    const washAnomaly = this.detectWashTrading();
    if (washAnomaly) {
      await this.handleAnomaly(washAnomaly);
    }

    // 5. Check for volume anomalies
    const volumeAnomaly = this.detectVolumeAnomaly();
    if (volumeAnomaly) {
      await this.handleAnomaly(volumeAnomaly);
    }
  }

  /**
   * Detect whale movements (transfers > X% of supply)
   */
  private detectWhaleActivity(): AnomalyReport | null {
    const now = Date.now();
    const recentTxs = this.recentTransactions.filter(
      tx => now - tx.timestamp < this.TX_WINDOW_MS
    );

    for (const tx of recentTxs) {
      const percentOfSupply = tx.amount.div(this.totalSupply).mul(100);

      if (percentOfSupply.gte(this.whaleThresholdPercent)) {
        this.knownWhales.add(tx.from);

        return {
          type: 'whale',
          severity: percentOfSupply.gte(5) ? 'critical' : percentOfSupply.gte(2) ? 'high' : 'medium',
          description: `Whale movement detected: ${percentOfSupply.toFixed(2)}% of supply`,
          evidence: {
            signature: tx.signature,
            from: tx.from,
            to: tx.to,
            amount: tx.amount.toString(),
            percentOfSupply: percentOfSupply.toString(),
          },
          recommendedAction: percentOfSupply.gte(5) ? 'pause' : 'alert',
        };
      }
    }

    return null;
  }

  /**
   * Detect rapid price drops (potential dump)
   */
  private detectPriceManipulation(): AnomalyReport | null {
    if (this.priceHistory.length < 2) return null;

    const now = Date.now();
    const recentPrices = this.priceHistory.filter(
      p => now - p.timestamp < this.PRICE_WINDOW_MS
    );

    if (recentPrices.length < 2) return null;

    const oldestPrice = recentPrices[0].price;
    const currentPrice = recentPrices[recentPrices.length - 1].price;
    const priceChange = currentPrice.sub(oldestPrice).div(oldestPrice).mul(100);

    // Detect sharp drops
    if (priceChange.lt(-this.priceDropTriggerPercent)) {
      return {
        type: 'price_manipulation',
        severity: priceChange.lt(-30) ? 'critical' : priceChange.lt(-20) ? 'high' : 'medium',
        description: `Rapid price drop detected: ${priceChange.toFixed(2)}% in ${this.PRICE_WINDOW_MS / 1000}s`,
        evidence: {
          oldPrice: oldestPrice.toString(),
          newPrice: currentPrice.toString(),
          percentChange: priceChange.toString(),
          timeWindowMs: this.PRICE_WINDOW_MS,
        },
        recommendedAction: priceChange.lt(-25) ? 'pause' : 'alert',
      };
    }

    // Detect pump and dump pattern (sharp rise followed by sharp fall)
    if (recentPrices.length >= 3) {
      const midPoint = Math.floor(recentPrices.length / 2);
      const midPrice = recentPrices[midPoint].price;

      const pumpPercent = midPrice.sub(oldestPrice).div(oldestPrice).mul(100);
      const dumpPercent = currentPrice.sub(midPrice).div(midPrice).mul(100);

      if (pumpPercent.gt(20) && dumpPercent.lt(-15)) {
        return {
          type: 'pump_dump',
          severity: 'critical',
          description: `Pump and dump pattern detected: +${pumpPercent.toFixed(2)}% then ${dumpPercent.toFixed(2)}%`,
          evidence: {
            pumpPercent: pumpPercent.toString(),
            dumpPercent: dumpPercent.toString(),
            timeWindowMs: this.PRICE_WINDOW_MS,
          },
          recommendedAction: 'pause',
        };
      }
    }

    return null;
  }

  /**
   * Detect sandwich attack patterns
   */
  private detectSandwichAttacks(): AnomalyReport | null {
    const now = Date.now();
    const recentTxs = this.recentTransactions.filter(
      tx => now - tx.timestamp < 30000 // 30 second window
    );

    // Look for buy-victim-sell pattern from same address
    for (let i = 0; i < recentTxs.length - 2; i++) {
      const tx1 = recentTxs[i];
      const tx2 = recentTxs[i + 1];
      const tx3 = recentTxs[i + 2];

      // Sandwich pattern: buy from A, then victim tx, then sell from A
      if (
        tx1.type === 'buy' &&
        tx3.type === 'sell' &&
        tx1.from === tx3.from &&
        tx2.from !== tx1.from
      ) {
        this.suspiciousAddresses.set(
          tx1.from,
          (this.suspiciousAddresses.get(tx1.from) || 0) + 1
        );

        return {
          type: 'sandwich',
          severity: 'high',
          description: 'Potential sandwich attack detected',
          evidence: {
            attacker: tx1.from,
            victim: tx2.from,
            buyTx: tx1.signature,
            victimTx: tx2.signature,
            sellTx: tx3.signature,
            attackCount: this.suspiciousAddresses.get(tx1.from),
          },
          recommendedAction: 'alert',
        };
      }
    }

    return null;
  }

  /**
   * Detect wash trading (same entity trading with itself)
   */
  private detectWashTrading(): AnomalyReport | null {
    const now = Date.now();
    const recentTxs = this.recentTransactions.filter(
      tx => now - tx.timestamp < this.TX_WINDOW_MS
    );

    // Track address pairs
    const addressPairs = new Map<string, number>();

    for (const tx of recentTxs) {
      const pairKey = [tx.from, tx.to].sort().join('-');
      addressPairs.set(pairKey, (addressPairs.get(pairKey) || 0) + 1);
    }

    // High frequency between same pair = potential wash trading
    for (const [pair, count] of addressPairs) {
      if (count >= 5) { // 5+ transactions in 1 minute between same addresses
        return {
          type: 'wash_trade',
          severity: count >= 10 ? 'high' : 'medium',
          description: `Potential wash trading detected: ${count} transactions between same addresses`,
          evidence: {
            addressPair: pair,
            transactionCount: count,
            timeWindowMs: this.TX_WINDOW_MS,
          },
          recommendedAction: 'alert',
        };
      }
    }

    return null;
  }

  /**
   * Detect unusual volume spikes
   */
  private detectVolumeAnomaly(): AnomalyReport | null {
    const now = Date.now();

    // Calculate baseline volume (last hour)
    const baselineVolume = this.priceHistory
      .filter(p => now - p.timestamp < this.VOLUME_BASELINE_WINDOW_MS)
      .reduce((sum, p) => sum.add(p.volume), new Decimal(0));

    // Calculate recent volume (last 5 minutes)
    const recentVolume = this.priceHistory
      .filter(p => now - p.timestamp < this.PRICE_WINDOW_MS)
      .reduce((sum, p) => sum.add(p.volume), new Decimal(0));

    // Normalize to same time window
    const baselineRate = baselineVolume.div(12); // 5-min average from 60 min
    const volumeMultiplier = baselineRate.gt(0)
      ? recentVolume.div(baselineRate)
      : new Decimal(0);

    if (volumeMultiplier.gte(this.volumeSpikeMultiplier)) {
      return {
        type: 'frontrun',
        severity: volumeMultiplier.gte(20) ? 'critical' : volumeMultiplier.gte(10) ? 'high' : 'medium',
        description: `Volume spike detected: ${volumeMultiplier.toFixed(1)}x normal`,
        evidence: {
          baselineVolume: baselineRate.toString(),
          recentVolume: recentVolume.toString(),
          multiplier: volumeMultiplier.toString(),
        },
        recommendedAction: volumeMultiplier.gte(15) ? 'pause' : 'alert',
      };
    }

    return null;
  }

  private async handleAnomaly(anomaly: AnomalyReport): Promise<void> {
    logger.warn({ anomaly }, 'Anomaly detected');

    // Send alert
    const level: AlertLevel = anomaly.severity === 'critical' ? 'critical'
      : anomaly.severity === 'high' ? 'warning'
        : 'info';

    await this.alerts.sendAlert(
      `🚨 ${anomaly.type.toUpperCase()}: ${anomaly.description}`,
      JSON.stringify(anomaly.evidence, null, 2),
      level
    );

    // Auto-pause if enabled and recommended
    if (this.autoPauseEnabled && anomaly.recommendedAction === 'pause') {
      await this.triggerEmergencyPause(anomaly);
    }
  }

  private async triggerEmergencyPause(anomaly: AnomalyReport): Promise<void> {
    logger.error({ anomaly }, 'TRIGGERING EMERGENCY PAUSE');

    await this.alerts.sendAlert(
      '🛑 EMERGENCY PAUSE TRIGGERED',
      `Reason: ${anomaly.type} - ${anomaly.description}\n\nEvidence: ${JSON.stringify(anomaly.evidence, null, 2)}`,
      'critical'
    );

    // TODO: Call emergency_pause program instruction
    // This requires guardian signature
  }

  /**
   * Add a price snapshot for monitoring
   */
  addPriceSnapshot(price: Decimal, volume: Decimal): void {
    this.priceHistory.push({
      timestamp: Date.now(),
      price,
      volume,
    });
    this.cleanupOldData();
  }

  /**
   * Manually report a whale address
   */
  reportWhale(address: string): void {
    this.knownWhales.add(address);
    logger.info({ address }, 'Whale address added');
  }

  /**
   * Get current monitoring stats
   */
  getStats(): Record<string, any> {
    return {
      running: this.running,
      knownWhales: Array.from(this.knownWhales),
      suspiciousAddresses: Object.fromEntries(this.suspiciousAddresses),
      recentTransactionCount: this.recentTransactions.length,
      priceHistoryLength: this.priceHistory.length,
    };
  }

  private cleanupOldData(): void {
    const now = Date.now();

    // Keep last hour of transactions
    this.recentTransactions = this.recentTransactions.filter(
      tx => now - tx.timestamp < this.VOLUME_BASELINE_WINDOW_MS
    );

    // Keep last hour of price history
    this.priceHistory = this.priceHistory.filter(
      p => now - p.timestamp < this.VOLUME_BASELINE_WINDOW_MS
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Main entry point
if (require.main === module) {
  const safeguards = new SafeguardSystem();

  process.on('SIGINT', async () => {
    await safeguards.stop();
    process.exit(0);
  });

  safeguards.start().catch(error => {
    logger.error('Fatal error:', error);
    process.exit(1);
  });
}
