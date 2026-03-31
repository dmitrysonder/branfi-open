import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import * as crypto from 'crypto';

@Injectable()
export class RedisService implements OnModuleInit {
  private messageHistoryLength = 10;
  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async onModuleInit() {
    //await this.flushall();
  }

  async incr(key: string) {
    return await this.redis.incr(key);
  }

  async expire(key: string, seconds: number) {
    return await this.redis.expire(key, seconds);
  }

  async addMessages(chatId: string, messages: any[]) {
    const key = `messages:${chatId}`;
    await this.redis.lpush(key, ...messages.map((m) => JSON.stringify(m)));
    await this.redis.ltrim(key, 0, this.messageHistoryLength - 1);
  }

  async getMessages(chatId: string) {
    const key = `messages:${chatId}`;
    const messages = await this.redis.lrange(key, 0, -1);
    return messages.reverse().map((m) => JSON.parse(m));
  }

  async set(key: string, value: any) {
    await this.redis.set(key, JSON.stringify(value));
  }

  async get(key: string) {
    return await this.redis.get(key);
  }

  async del(key: string) {
    await this.redis.del(key);
  }

  async ttl(key: string) {
    return await this.redis.ttl(key);
  }

  // User states management
  async setUserState(userId: string, state: any) {
    const key = `user_state:${userId}`;
    await this.redis.set(key, JSON.stringify(state));
    // TTL 30 минут для состояний пользователей
    await this.redis.expire(key, 30 * 60);
  }

  async getUserState(userId: string) {
    const key = `user_state:${userId}`;
    const state = await this.redis.get(key);
    return state ? JSON.parse(state) : null;
  }

  async deleteUserState(userId: string) {
    const key = `user_state:${userId}`;
    await this.redis.del(key);
  }

  // Digest caching methods
  async setDigest(
    topicId: string,
    articlesIdsHash: string,
    lang: string,
    digest: string,
    ttlMinutes: number = 60,
  ) {
    const key = `digest:${topicId}:${articlesIdsHash}:${lang}`;
    await this.redis.set(key, digest, 'EX', ttlMinutes * 60);
  }

  async getDigest(topicId: string, articlesIdsHash: string, lang: string): Promise<string | null> {
    const key = `digest:${topicId}:${articlesIdsHash}:${lang}`;
    return await this.redis.get(key);
  }

  async deleteDigest(topicId: string, articlesIdsHash: string, lang: string) {
    const key = `digest:${topicId}:${articlesIdsHash}:${lang}`;
    await this.redis.del(key);
  }

  // Helper method to generate hash from article IDs
  generateArticlesHash(articleIds: string[]): string {
    const sortedIds = [...articleIds].sort();
    return crypto.createHash('md5').update(sortedIds.join(',')).digest('hex');
  }

  // ===== Article deduplication helpers =====
  /**
   * Mark an article as already sent to the user for the given topic.
   * A simple key without TTL is used so the information is kept indefinitely.
   */
  async markArticleSent({
    userId,
    topicId,
    articleId,
  }: {
    userId: string;
    topicId: string;
    articleId: string;
  }): Promise<void> {
    const key = `${userId}:${topicId}:${articleId}`;
    await this.redis.set(key, '1');
  }

  /**
   * Check whether the article has been sent to the user for the specified topic.
   */
  async isArticleSent({
    userId,
    topicId,
    articleId,
  }: {
    userId: string;
    topicId: string;
    articleId: string;
  }): Promise<boolean> {
    const key = `${userId}:${topicId}:${articleId}`;
    return (await this.redis.exists(key)) === 1;
  }

  private async flushall() {
    await this.redis.flushall();
  }
}
