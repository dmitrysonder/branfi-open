import { Injectable, Logger } from '@nestjs/common';
import { DbService } from '../db/db.service';
import {
  Topic,
  Source,
  Article,
  TopicSource,
  TopicArticle,
  TopicUser,
  SourceType,
  SendMode,
  SendSchedule,
  ScheduleDay,
  Prisma,
  ArticleType,
  User,
  Plan,
} from '@prisma/client';
import { getPlanLimits } from '@src/common/limits';

@Injectable()
export class ContentService {
  private readonly logger = new Logger('ContentService');

  constructor(private readonly db: DbService) {}

  // ===== TOPIC METHODS =====

  /**
   * Creates a new Topic (shared object) and immediately links it to the user via TopicUser.
   * Returns the created Topic.
   */
  async createTopic(data: {
    title: string;
    prompt: string;
    userId: string;
    recommendedSources: string[];
    mode?: SendMode;
    schedule?: SendSchedule;
    scheduleDay?: ScheduleDay;
    scheduleTime?: string;
  }): Promise<Topic> {
    const {
      userId,
      mode = SendMode.DEMAND,
      schedule,
      scheduleDay,
      scheduleTime,
      ...topicData
    } = data;

    // 1. Create Topic (without user-specific fields)
    const topic = await this.db.topic.create({
      data: {
        ...topicData,
        processedPrompt: {},
        createdById: userId,
      },
    });

    // 2. Create TopicUser link with individual settings
    await this.db.topicUser.create({
      data: {
        userId,
        topicId: topic.id,
        mode,
        schedule,
        scheduleDay,
        scheduleTime,
      },
    });

    return topic;
  }

  async getBrokenSource(url: string) {
    return this.db.brokenSources.findUnique({
      where: { url },
    });
  }

  async getTopSources(limit: number) {
    return this.db.source.findMany({
      orderBy: {
        topics: { _count: 'desc' },
      },
      take: limit,
    });
  }

  async createBrokenSource(url: string) {
    const immortalDomains = ['reddit.com', 'github.com', 't.me'];
    if (immortalDomains.some((domain) => url.includes(domain))) {
      return;
    }

    try {
      await this.db.brokenSources.create({
        data: { url },
      });
    } catch (error) {
      this.logger.warn(`Duplicate broken source: ${url}`);
    }
  }

  /**
   * Returns Topic with related sources & articles and first linked user (for backward compatibility).
   * NOTE: Prefer getUserTopic for user-specific access checks.
   */
  async getTopicById(id: string) {
    const topic = await this.db.topic.findUnique({
      where: { id },
      include: {
        users: {
          include: { user: true },
        },
        sources: {
          include: { source: true },
        },
        articleLinks: {
          include: { article: true },
        },
      },
    });

    if (!topic) return null;

    // Attach first user for legacy code paths
    const firstUser = topic.users.length ? topic.users[0].user : undefined;
    return { ...topic, user: firstUser };
  }

  /** Get all topics linked to a specific user (pivot TopicUser). */
  async getUserTopics(userId: string) {
    const links = await this.db.topicUser.findMany({
      where: { userId },
      include: {
        topic: {
          include: {
            sources: {
              include: { source: true },
            },
            articleLinks: {
              include: { article: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return links.map((l) => ({ ...l.topic, disabled: l.disabled }));
  }

  /** Returns topic only if the user is linked to it and link isn't disabled (unless includeDisabled=true). */
  async getUserTopic(userId: string, topicId: string) {
    const link = await this.db.topicUser.findUnique({
      where: { userId_topicId: { userId, topicId } },
      include: {
        topic: {
          include: {
            sources: {
              include: { source: true },
            },
            articleLinks: {
              include: { article: true },
            },
          },
        },
      },
    });

    if (!link) return null;

    return {
      ...link.topic,
      settings: link,
      disabled: link.disabled,
      powerSearch: link.powerSearch,
    };
  }

  /** Check existence of enabled user–topic link. */
  async userHasTopic(userId: string, topicId: string): Promise<boolean> {
    const count = await this.db.topicUser.count({ where: { userId, topicId, disabled: false } });
    return count > 0;
  }

  /** Toggle powerSearch flag for user-topic link. */
  async toggleUserTopicPowerSearch(userId: string, topicId: string): Promise<boolean> {
    const link = await this.db.topicUser.findUnique({
      where: { userId_topicId: { userId, topicId } },
    });

    if (!link) {
      throw new Error('Topic not found for user');
    }

    const newPowerSearch = !link.powerSearch;

    await this.db.topicUser.update({
      where: { userId_topicId: { userId, topicId } },
      data: { powerSearch: newPowerSearch },
    });

    return newPowerSearch;
  }

  /**
   * Returns all TopicUser links for a topic with attached User object.
   */
  async getTopicUsers(topicId: string, onlyEnabled = false) {
    return this.db.topicUser.findMany({
      where: { topicId, ...(onlyEnabled ? { disabled: false } : {}) },
      include: { user: true },
      distinct: ['userId'],
    });
  }

  async getTopicsBySource(sourceId: string) {
    return this.db.topicSource.findMany({
      where: { sourceId },
      include: { topic: true },
      distinct: ['topicId'],
    });
  }

  /** Update per-user topic settings (mode, schedule, etc.). */
  async updateTopicUser(
    userId: string,
    topicId: string,
    data: {
      mode?: SendMode;
      schedule?: SendSchedule | null;
      scheduleDay?: ScheduleDay | null;
      scheduleTime?: string | null;
      lastResponseAt?: Date | null;
    },
  ): Promise<TopicUser> {
    return this.db.topicUser.update({
      where: { userId_topicId: { userId, topicId } },
      data,
    });
  }

  /** Links an existing topic to user; returns link (or existing link). */
  async addUserToTopic(userId: string, topicId: string): Promise<TopicUser> {
    const existing = await this.db.topicUser.findUnique({
      where: { userId_topicId: { userId, topicId } },
    });
    if (existing) return existing;
    return this.db.topicUser.create({
      data: { userId, topicId },
    });
  }

  // Legacy alias – will be removed after refactor
  async getTopicsByUserId(userId: string) {
    return this.getUserTopics(userId);
  }

  async getTopicsTitlesByUserId(userId: string): Promise<string[]> {
    const topics = await this.getUserTopics(userId);
    return topics.map((t) => t.title);
  }

  /**
   * Update shared topic fields (title, prompt, embeddings, etc.).
   * NOTE: Per-user settings (mode, schedule…) are handled by updateTopicUser.
   */
  async updateTopic(
    id: string,
    data: {
      title?: string;
      prompt?: string;
      recommendedSources?: string[];
    },
  ): Promise<Topic> {
    return this.db.topic.update({
      where: { id },
      data,
    });
  }

  async deleteTopic(id: string): Promise<void> {
    // Удаляем связи с источниками и статьями
    await this.db.topicSource.deleteMany({
      where: { topicId: id },
    });

    await this.db.topicArticle.deleteMany({
      where: { topicId: id },
    });

    // Удаляем сам топик
    await this.db.topic.delete({
      where: { id },
    });
  }

  // ===== SOURCE METHODS =====

  async createSource(data: {
    url: string;
    type: SourceType;
    name?: string;
    description?: string;
  }): Promise<Source | null> {
    try {
      return await this.db.source.create({
        data,
      });
    } catch (error) {
      return this.getSourceByUrl(data.url);
    }
  }

  async getSourceById(id: string): Promise<Source | null> {
    return this.db.source.findUnique({
      where: { id },
      include: {
        articles: {
          orderBy: { timestamp: 'desc' },
          take: 10,
        },
        topics: {
          include: {
            topic: true,
          },
        },
      },
    });
  }

  async getSourceByUrl(url: string): Promise<Source | null> {
    return this.db.source.findUnique({
      where: { url },
    });
  }

  async getSourcesByType(type: SourceType): Promise<Source[]> {
    return this.db.source.findMany({
      where: { type },
      include: {
        articles: {
          orderBy: { timestamp: 'desc' },
          take: 5,
        },
      },
    });
  }

  async updateSource(
    id: string,
    data: {
      name?: string;
      type?: SourceType;
      lastParsed?: Date;
    },
  ): Promise<Source> {
    return this.db.source.update({
      where: { id },
      data,
    });
  }

  async deleteSource(id: string): Promise<void> {
    // Удаляем связи с топиками
    await this.db.topicSource.deleteMany({
      where: { sourceId: id },
    });

    // Удаляем связи статей с топиками
    const articles = await this.db.article.findMany({
      where: { sourceId: id },
      select: { id: true },
    });

    for (const article of articles) {
      await this.db.topicArticle.deleteMany({
        where: { articleId: article.id },
      });
    }

    // Удаляем статьи источника
    await this.db.article.deleteMany({
      where: { sourceId: id },
    });

    // Удаляем сам источник
    await this.db.source.delete({
      where: { id },
    });
  }

  // ===== ARTICLE METHODS =====

  async getArticleById(id: string): Promise<Article | null> {
    return this.db.article.findUnique({
      where: { id },
      include: {
        source: true,
        topicLinks: {
          include: {
            topic: true,
          },
        },
      },
    });
  }

  async getArticlesByIds(ids: string[]): Promise<Article[]> {
    return this.db.article.findMany({
      where: { id: { in: ids } },
    });
  }

  async getArticlesByUrls(urls: string[]): Promise<Article[]> {
    return this.db.article.findMany({
      where: { url: { in: urls } },
    });
  }

  async getArticlesBySourceId(
    sourceId: string,
    options?: {
      limit?: number;
      offset?: number;
      since?: Date;
    },
  ): Promise<Article[]> {
    const { limit = 20, offset = 0, since } = options || {};

    return this.db.article.findMany({
      where: {
        sourceId,
        ...(since && { timestamp: { gte: since } }),
      },
      orderBy: { timestamp: 'desc' },
      take: limit,
      skip: offset,
      include: {
        source: true,
      },
    });
  }

  async getRecentArticles(limit = 50): Promise<Article[]> {
    return this.db.article.findMany({
      orderBy: { timestamp: 'desc' },
      take: limit,
      include: {
        source: true,
      },
    });
  }

  async updateArticle(
    id: string,
    data: {
      title?: string;
      content?: string;
      summary?: string;
      scoring?: any;
      type?: ArticleType;
    },
  ): Promise<Article> {
    const { scoring, type, ...updateData } = data;

    return this.db.article.update({
      where: { id },
      data: {
        ...updateData,
        ...(scoring && { scoring }),
        ...(type && { type }),
      },
    });
  }

  async deleteArticle(id: string): Promise<void> {
    // Удаляем связи с топиками
    await this.db.topicArticle.deleteMany({
      where: { articleId: id },
    });

    // Удаляем саму статью
    await this.db.article.delete({
      where: { id },
    });
  }

  // ===== TOPIC-SOURCE RELATIONS =====

  async linkTopicToSource(topicId: string, sourceId: string): Promise<TopicSource> {
    return this.db.topicSource.create({
      data: {
        topicId,
        sourceId,
      },
    });
  }

  async unlinkTopicFromSource(topicId: string, sourceId: string): Promise<void> {
    await this.db.topicSource.delete({
      where: {
        topicId_sourceId: {
          topicId,
          sourceId,
        },
      },
    });
  }

  async getTopicSources(topicId: string): Promise<Source[]> {
    const topicSources = await this.db.topicSource.findMany({
      where: { topicId },
      include: {
        source: true,
      },
    });

    return topicSources.map((ts) => ts.source);
  }

  async getTopicSourceLink(topicId: string, sourceId: string): Promise<TopicSource | null> {
    return this.db.topicSource.findUnique({
      where: { topicId_sourceId: { topicId, sourceId } },
    });
  }

  async getSourceTopics(sourceId: string): Promise<Topic[]> {
    const topicSources = await this.db.topicSource.findMany({
      where: { sourceId },
      include: {
        topic: true,
      },
    });

    return topicSources.map((ts) => ts.topic);
  }

  // ===== TOPIC-ARTICLE RELATIONS =====

  async linkTopicToArticle(
    topicId: string,
    articleId: string,
    promptScore?: number,
  ): Promise<TopicArticle> {
    return this.db.topicArticle.create({
      data: {
        topicId,
        articleId,
        promptScore,
      },
    });
  }

  async unlinkTopicFromArticle(topicId: string, articleId: string): Promise<void> {
    await this.db.topicArticle.delete({
      where: {
        topicId_articleId: {
          topicId,
          articleId,
        },
      },
    });
  }

  async updateTopicArticleScore(
    topicId: string,
    articleId: string,
    promptScore: number,
  ): Promise<TopicArticle> {
    return this.db.topicArticle.update({
      where: {
        topicId_articleId: {
          topicId,
          articleId,
        },
      },
      data: {
        promptScore,
      },
    });
  }

  async getTopicArticles(
    topicId: string,
    options?: {
      minScore?: number;
      limit?: number;
      offset?: number;
      since?: Date | null;
    },
  ) {
    const { minScore, limit, offset = 0, since } = options || {};

    const topicArticles = await this.db.topicArticle.findMany({
      where: {
        topicId,
        ...(minScore && { promptScore: { gte: minScore } }),
        ...(since && { createdAt: { gte: since } }),
      },
      include: {
        article: {
          include: {
            source: true,
          },
        },
      },
      orderBy: [{ promptScore: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      skip: offset,
    });

    return topicArticles.map((ta) => ({
      ...ta.article,
      source: ta.article.source.url,
    }));
  }

  async getArticleTopics(articleId: string): Promise<Topic[]> {
    const topicArticles = await this.db.topicArticle.findMany({
      where: { articleId },
      include: {
        topic: true,
      },
    });

    return topicArticles.map((ta) => ta.topic);
  }

  // ===== ADVANCED SEARCH AND FILTERING =====

  async searchArticles(query: {
    text?: string;
    sourceIds?: string[];
    topicIds?: string[];
    since?: Date;
    until?: Date;
    limit?: number;
    offset?: number;
  }): Promise<Article[]> {
    const { text, sourceIds, topicIds, since, until, limit = 20, offset = 0 } = query;

    const where: Prisma.ArticleWhereInput = {};

    if (text) {
      where.OR = [
        { title: { contains: text, mode: 'insensitive' } },
        { content: { contains: text, mode: 'insensitive' } },
        { summary: { contains: text, mode: 'insensitive' } },
      ];
    }

    if (sourceIds?.length) {
      where.sourceId = { in: sourceIds };
    }

    if (topicIds?.length) {
      where.topicLinks = {
        some: {
          topicId: { in: topicIds },
        },
      };
    }

    if (since || until) {
      where.timestamp = {};
      if (since) where.timestamp.gte = since;
      if (until) where.timestamp.lte = until;
    }

    return this.db.article.findMany({
      where,
      include: {
        source: true,
        topicLinks: {
          include: {
            topic: true,
          },
        },
      },
      orderBy: { timestamp: 'desc' },
      take: limit,
      skip: offset,
    });
  }

  async getTopicsWithArticleCount(
    userId: string,
  ): Promise<Array<Topic & { articleCount: number }>> {
    const links = await this.db.topicUser.findMany({
      where: { userId },
      include: {
        topic: {
          include: {
            _count: { select: { articleLinks: true } },
          },
        },
      },
    });

    return links.map((l) => ({
      ...l.topic,
      articleCount: l.topic._count.articleLinks,
    }));
  }

  async getSourcesWithArticleCount(): Promise<Array<Source & { articleCount: number }>> {
    const sources = await this.db.source.findMany({
      include: {
        _count: {
          select: {
            articles: true,
          },
        },
      },
    });

    return sources.map((source) => ({
      ...source,
      articleCount: source._count.articles,
    }));
  }

  // ===== BULK OPERATIONS =====

  async createMultipleArticles(
    articles: Array<{
      title: string;
      url: string;
      content: string;
      sourceId: string;
      timestamp: Date;
      metadata?: any;
      summary?: string;
    }>,
  ) {
    return await this.db.article.createManyAndReturn({
      data: articles,
      skipDuplicates: true,
    });
  }

  async linkArticlesToTopics(topicIds: string[], sourceId: string): Promise<void> {
    const data: { topicId: string; articleId: string }[] = [];

    const articles = await this.getArticlesBySourceId(sourceId);

    for (const topicId of topicIds) {
      for (const article of articles) {
        data.push({
          topicId,
          articleId: article.id,
        });
      }
    }

    await this.db.topicArticle.createMany({
      data,
      skipDuplicates: true,
    });
  }

  async getTopicsByIds(ids: string[]): Promise<Topic[]> {
    if (!ids.length) return [];
    return this.db.topic.findMany({ where: { id: { in: ids } } });
  }

  /** Returns true if user is owner (createdById) of topic. */
  async isTopicOwner(userId: string, topicId: string): Promise<boolean> {
    const topic = await this.db.topic.findUnique({
      where: { id: topicId },
      select: { createdById: true },
    });
    return topic?.createdById === userId;
  }

  /** Forks topic for user (copy + link) and returns new Topic */
  async forkTopicForUser(userId: string, topicId: string): Promise<Topic> {
    // Fetch original topic and user link (settings)
    const [topic, link] = await Promise.all([
      this.db.topic.findUnique({ where: { id: topicId }, include: { sources: true } }),
      this.db.topicUser.findUnique({ where: { userId_topicId: { userId, topicId } } }),
    ]);

    if (!topic) throw new Error('Topic not found');

    // Create clone Topic
    const { id: _oldId, createdAt: _ca, ...cloneData } = topic as any;
    const newTopic = await this.db.topic.create({
      data: {
        title: cloneData.title,
        prompt: cloneData.prompt,
        processedPrompt: cloneData.processedPrompt,
        createdById: userId,
      },
    });

    // Copy sources
    if (topic.sources.length) {
      await this.db.topicSource.createMany({
        data: topic.sources.map((ts) => ({ topicId: newTopic.id, sourceId: ts.sourceId })),
        skipDuplicates: true,
      });
    }

    // Remove old link and create new link with same settings
    if (link) {
      await this.db.topicUser.delete({ where: { id: link.id } });
      await this.db.topicUser.create({
        data: {
          userId,
          topicId: newTopic.id,
          mode: link.mode,
          schedule: link.schedule,
          scheduleDay: link.scheduleDay,
          scheduleTime: link.scheduleTime,
          lastResponseAt: link.lastResponseAt,
        },
      });
    } else {
      await this.db.topicUser.create({ data: { userId, topicId: newTopic.id } });
    }

    return newTopic;
  }

  /** Remove user-topic link */
  async removeUserFromTopic(userId: string, topicId: string): Promise<void> {
    await this.db.topicUser.delete({ where: { userId_topicId: { userId, topicId } } });
  }

  /** Count active (not disabled) topics for a user */
  async countTopics(userId: string): Promise<number> {
    return this.db.topicUser.count({ where: { userId } });
  }

  /** Count total sources across all active user topics */
  async countUserSources(userId: string): Promise<number> {
    const links = await this.db.topicUser.findMany({
      where: { userId },
      select: { topicId: true },
    });

    if (!links.length) return 0;

    return this.db.topicSource.count({
      where: { topicId: { in: links.map((l) => l.topicId) } },
    });
  }

  /**
   * Applies FREE plan limitations: keeps only the very first topic (if it has ≤2 sources)
   * and disables all other TopicUser links for the user.
   */
  async enforceFreePlanLimits(userId: string): Promise<void> {
    const links = await this.db.topicUser.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });

    if (!links.length) return;

    const firstLink = links[0];
    const firstSources = await this.db.topicSource.count({ where: { topicId: firstLink.topicId } });

    const limits = getPlanLimits(Plan.FREE);

    // Enable/disable first topic depending on its source count
    await this.db.topicUser.update({
      where: { id: firstLink.id },
      data: { disabled: firstSources > limits.sources },
    });

    // Disable all subsequent topics
    const otherIds = links.slice(1).map((l) => l.id);
    if (otherIds.length) {
      await this.db.topicUser.updateMany({
        where: { id: { in: otherIds } },
        data: { disabled: true },
      });
    }
  }

  /**
   * Удаляет статьи старше указанного количества дней.
   * По умолчанию удаляет статьи старше 30 дней (1 месяц).
   */
  async deleteOldArticles(olderThanDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    // Сначала находим статьи для удаления
    const oldArticles = await this.db.article.findMany({
      where: {
        createdAt: {
          lt: cutoffDate,
        },
      },
      select: { id: true },
    });

    if (oldArticles.length === 0) {
      this.logger.log('No old articles found to delete');
      return 0;
    }

    const articleIds = oldArticles.map((article) => article.id);

    // Удаляем связи с топиками
    await this.db.topicArticle.deleteMany({
      where: {
        articleId: { in: articleIds },
      },
    });

    // Удаляем сами статьи
    const result = await this.db.article.deleteMany({
      where: {
        id: { in: articleIds },
      },
    });

    this.logger.log(`Deleted ${result.count} articles older than ${olderThanDays} days`);
    return result.count;
  }
}
