import { SourceType } from '@prisma/client';
import { Logger } from '@nestjs/common';
// Safely edits a Telegram bot message; falls back to sending a new message if editing fails.
export async function safeEditMessage(ctx: any, text: string, options?: any, logger?: Logger) {
  if (!ctx) {
    return;
  }
  try {
    await ctx.editMessageText(text, options);
  } catch (error: any) {
    if (logger) {
      logger.warn('Failed to edit message, sending new one:', error?.message || error);
    }
    try {
      await ctx.reply(text, options);
    } catch (replyError: any) {
      if (logger) {
        logger.error('Failed to send new message:', replyError);
      }
      throw replyError;
    }
  }
}

// Extracts a human-readable host name from a URL.
export function extractNameFromUrl(url: string, sourceType: SourceType): string {
  try {
    const urlObj = new URL(url);
    if (sourceType === SourceType.RSSHUB || url.includes(process.env.RSSHUB_URL || '')) {
      const rssHubUrl = process.env.RSSHUB_URL;
      if (!rssHubUrl) {
        return url;
      }
      return url.replace(rssHubUrl, '');
    } else if (sourceType === SourceType.RSS) {
      return urlObj.hostname.replace('www.', '');
    } else if (sourceType === SourceType.REDDIT) {
      const subreddit = urlObj.pathname.split('/')[2];
      return subreddit ? `${urlObj.hostname.replace('www.', '')}/r/${subreddit}` : urlObj.hostname;
    } else {
      return urlObj.hostname.replace('www.', '');
    }
  } catch (_) {
    return url;
  }
}
