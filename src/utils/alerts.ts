/**
 * Alert Service for Telegram and Discord notifications
 */

import axios from 'axios';
import { config } from '../config';
import { logger } from './logger';

export type AlertLevel = 'info' | 'warning' | 'critical';

interface AlertOptions {
  silent?: boolean;
  parseMode?: 'HTML' | 'Markdown';
}

export class AlertService {
  private telegramBotToken: string;
  private telegramChatId: string;
  private discordWebhookUrl: string;

  constructor() {
    this.telegramBotToken = config.telegramBotToken;
    this.telegramChatId = config.telegramAlertChatId;
    this.discordWebhookUrl = config.discordWebhookUrl;
  }

  /**
   * Send alert to all configured channels
   */
  async sendAlert(
    title: string,
    message: string,
    level: AlertLevel = 'info',
    options: AlertOptions = {}
  ): Promise<void> {
    const emoji = this.getLevelEmoji(level);
    const formattedTitle = `${emoji} ${title}`;

    // Send to all configured channels in parallel
    const promises: Promise<void>[] = [];

    if (this.telegramBotToken && this.telegramChatId) {
      promises.push(this.sendTelegram(formattedTitle, message, options));
    }

    if (this.discordWebhookUrl) {
      promises.push(this.sendDiscord(formattedTitle, message, level));
    }

    try {
      await Promise.allSettled(promises);
    } catch (error) {
      logger.error('Failed to send alerts:', error);
    }
  }

  /**
   * Send Telegram message
   */
  private async sendTelegram(
    title: string,
    message: string,
    options: AlertOptions = {}
  ): Promise<void> {
    try {
      const text = `*${title}*\n\n\`\`\`\n${message}\n\`\`\``;

      await axios.post(
        `https://api.telegram.org/bot${this.telegramBotToken}/sendMessage`,
        {
          chat_id: this.telegramChatId,
          text,
          parse_mode: options.parseMode || 'Markdown',
          disable_notification: options.silent,
        }
      );

      logger.debug('Telegram alert sent');
    } catch (error) {
      logger.error('Telegram alert failed:', error);
    }
  }

  /**
   * Send Discord message via webhook
   */
  private async sendDiscord(
    title: string,
    message: string,
    level: AlertLevel
  ): Promise<void> {
    try {
      const color = this.getDiscordColor(level);

      await axios.post(this.discordWebhookUrl, {
        embeds: [
          {
            title,
            description: `\`\`\`\n${message}\n\`\`\``,
            color,
            timestamp: new Date().toISOString(),
            footer: {
              text: 'Memecoin Trading Bot',
            },
          },
        ],
      });

      logger.debug('Discord alert sent');
    } catch (error) {
      logger.error('Discord alert failed:', error);
    }
  }

  /**
   * Send critical alert (to all channels + phone notification)
   */
  async sendCriticalAlert(title: string, message: string): Promise<void> {
    await this.sendAlert(title, message, 'critical', { silent: false });

    // For production, integrate with PagerDuty/OpsGenie here
  }

  private getLevelEmoji(level: AlertLevel): string {
    switch (level) {
      case 'critical':
        return '🚨';
      case 'warning':
        return '⚠️';
      case 'info':
      default:
        return 'ℹ️';
    }
  }

  private getDiscordColor(level: AlertLevel): number {
    switch (level) {
      case 'critical':
        return 0xff0000; // Red
      case 'warning':
        return 0xffaa00; // Orange
      case 'info':
      default:
        return 0x00aaff; // Blue
    }
  }
}

export default AlertService;
