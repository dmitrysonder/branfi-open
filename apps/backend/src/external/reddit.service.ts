import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { withRetry } from '@src/common/utils';
import {
  RedditListingParams,
  RedditSortParams,
  RedditHotParams,
  RedditCommentsParams,
  RedditDuplicatesParams,
  RedditPost,
  RedditComment,
  RedditListing,
} from './external.types';

interface OAuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

interface RateLimitInfo {
  used: number;
  remaining: number;
  resetTime: number;
}

@Injectable()
export class RedditService {
  private readonly logger = new Logger(RedditService.name);
  private readonly baseUrl = 'https://oauth.reddit.com';
  private readonly authUrl = 'https://www.reddit.com/api/v1/access_token';
  private readonly userAgent: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private accessToken: string | null = null;
  private tokenExpiresAt: number = 0;

  constructor(private readonly configService: ConfigService) {
    this.userAgent = this.configService.get('REDDIT_USER_AGENT', 'branfi-bot/1.0');
    this.clientId = this.configService.get('REDDIT_CLIENT_ID') || '';
    this.clientSecret = this.configService.get('REDDIT_CLIENT_SECRET') || '';
    
    if (!this.clientId || !this.clientSecret) {
      this.logger.warn('Reddit OAuth credentials not configured');
    }
  }

  /**
   * Получить OAuth access token для приложения
   */
  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiresAt) {
      return this.accessToken;
    }

    if (!this.clientId || !this.clientSecret) {
      throw new Error('Reddit OAuth credentials not configured');
    }

    try {
      const credentials = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
      
      const response = await fetch(this.authUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'User-Agent': this.userAgent,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });

      if (!response.ok) {
        throw new Error(`OAuth error: ${response.status} ${response.statusText}`);
      }

      const tokenData: OAuthTokenResponse = await response.json();
      
      this.accessToken = tokenData.access_token;
      this.tokenExpiresAt = Date.now() + (tokenData.expires_in * 1000) - 60000; // вычитаем минуту для запаса
      
      this.logger.log('Successfully obtained Reddit OAuth access token');
      return this.accessToken;
    } catch (error) {
      this.logger.error(`Failed to get Reddit OAuth token: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Получить лучшие посты со всего Reddit
   */
  async getBest(params?: RedditListingParams): Promise<RedditListing<RedditPost>> {
    return this.makeRequest('/best', params);
  }

  /**
   * Получить горячие посты из указанного сабреддита или со всего Reddit
   */
  async getHot(subreddit?: string, params?: RedditHotParams): Promise<RedditListing<RedditPost>> {
    const path = subreddit ? `/r/${subreddit}/hot` : '/hot';
    return this.makeRequest(path, params);
  }

  /**
   * Получить новые посты из указанного сабреддита или со всего Reddit
   */
  async getNew(subreddit?: string, params?: RedditListingParams): Promise<RedditListing<RedditPost>> {
    const path = subreddit ? `/r/${subreddit}/new` : '/new';
    return this.makeRequest(path, params);
  }

  /**
   * Получить набирающие популярность посты
   */
  async getRising(subreddit?: string, params?: RedditListingParams): Promise<RedditListing<RedditPost>> {
    const path = subreddit ? `/r/${subreddit}/rising` : '/rising';
    return this.makeRequest(path, params);
  }

  /**
   * Получить топ посты
   */
  async getTop(subreddit?: string, params?: RedditSortParams): Promise<RedditListing<RedditPost>> {
    const path = subreddit ? `/r/${subreddit}/top` : '/top';
    return this.makeRequest(path, params);
  }

  /**
   * Получить противоречивые посты
   */
  async getControversial(subreddit?: string, params?: RedditSortParams): Promise<RedditListing<RedditPost>> {
    const path = subreddit ? `/r/${subreddit}/controversial` : '/controversial';
    return this.makeRequest(path, params);
  }

  /**
   * Получить посты по их fullnames
   */
  async getById(names: string[]): Promise<RedditListing<RedditPost>> {
    const namesStr = names.join(',');
    return this.makeRequest(`/by_id/${namesStr}`);
  }

  /**
   * Получить комментарии к посту
   */
  async getComments(
    subreddit: string,
    article: string,
    params?: Omit<RedditCommentsParams, 'article'>,
  ): Promise<[RedditListing<RedditPost>, RedditListing<RedditComment>]> {
    const path = `/r/${subreddit}/comments/${article}`;
    return this.makeRequest(path, params);
  }

  /**
   * Получить дубликаты поста
   */
  async getDuplicates(
    article: string,
    params?: Omit<RedditDuplicatesParams, 'article'>,
  ): Promise<RedditListing<RedditPost>> {
    const path = `/duplicates/${article}`;
    return this.makeRequest(path, params);
  }

  /**
   * Поиск по сабреддиту
   */
  async search(
    query: string,
    subreddit?: string,
    params?: RedditListingParams & {
      sort?: 'relevance' | 'hot' | 'top' | 'new' | 'comments';
      t?: 'hour' | 'day' | 'week' | 'month' | 'year' | 'all';
      type?: 'link' | 'sr' | 'user';
    },
  ): Promise<RedditListing<RedditPost>> {
    const path = subreddit ? `/r/${subreddit}/search` : '/search';
    return this.makeRequest(path, { ...params, q: query });
  }

  /**
   * Получить информацию о сабреддите
   */
  async getSubredditInfo(subreddit: string): Promise<any> {
    return this.makeRequest(`/r/${subreddit}/about`);
  }

  /**
   * Базовый метод для выполнения HTTP запросов к Reddit OAuth API
   */
  private async makeRequest(path: string, params?: Record<string, any>): Promise<any> {
    const accessToken = await this.getAccessToken();
    const url = new URL(path, this.baseUrl);
    
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      });
    }

    // Добавляем raw_json=1 для получения неэкранированного JSON
    url.searchParams.set('raw_json', '1');

    try {
      const response = await withRetry({
        operation: () =>
          fetch(url.toString(), {
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'User-Agent': this.userAgent,
              'Accept': 'application/json',
            },
          }),
        maxRetries: 3,
        initialDelay: 1000,
      });

      // Обрабатываем rate limit headers
      const rateLimitInfo = this.parseRateLimitHeaders(response.headers);
      if (rateLimitInfo) {
        this.logRateLimitInfo(rateLimitInfo);
      }

      if (!response.ok) {
        if (response.status === 401) {
          // Токен истек, сбрасываем его
          this.accessToken = null;
          this.tokenExpiresAt = 0;
          throw new Error('Reddit API authentication failed');
        }
        
        if (response.status === 429) {
          throw new Error('Reddit API rate limit exceeded');
        }
        
        throw new Error(`Reddit API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (data.error) {
        throw new Error(`Reddit API error: ${data.error}`);
      }

      return data;
    } catch (error) {
      this.logger.error(`Failed to fetch from Reddit API: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Парсинг заголовков rate limit
   */
  private parseRateLimitHeaders(headers: Headers): RateLimitInfo | null {
    const used = headers.get('x-ratelimit-used');
    const remaining = headers.get('x-ratelimit-remaining');
    const reset = headers.get('x-ratelimit-reset');

    if (used && remaining && reset) {
      return {
        used: parseInt(used, 10),
        remaining: parseInt(remaining, 10),
        resetTime: parseInt(reset, 10),
      };
    }

    return null;
  }

  /**
   * Логирование информации о rate limit
   */
  private logRateLimitInfo(rateLimitInfo: RateLimitInfo): void {
    const { used, remaining, resetTime } = rateLimitInfo;
    
    if (remaining < 10) {
      this.logger.warn(
        `Reddit API rate limit warning: ${used} used, ${remaining} remaining, resets in ${resetTime}s`
      );
    } else {
      this.logger.debug(
        `Reddit API rate limit: ${used} used, ${remaining} remaining, resets in ${resetTime}s`
      );
    }
  }

  /**
   * Получить текущую информацию о rate limit
   */
  async getRateLimitStatus(): Promise<RateLimitInfo | null> {
    try {
      const response = await this.makeRequest('/api/v1/me');
      return this.parseRateLimitHeaders(response.headers);
    } catch (error) {
      this.logger.error('Failed to get rate limit status', error);
      return null;
    }
  }

  /**
   * Парсер для извлечения основной информации из поста Reddit
   */
  parsePost(postData: any): RedditPost {
    return {
      id: postData.id,
      title: postData.title,
      selftext: postData.selftext,
      url: postData.url,
      author: postData.author,
      subreddit: postData.subreddit,
      created_utc: postData.created_utc,
      score: postData.score,
      num_comments: postData.num_comments,
      permalink: postData.permalink,
      domain: postData.domain,
      is_self: postData.is_self,
      thumbnail: postData.thumbnail,
      over_18: postData.over_18,
    };
  }

  /**
   * Парсер для извлечения основной информации из комментария Reddit
   */
  parseComment(commentData: any): RedditComment {
    return {
      id: commentData.id,
      author: commentData.author,
      body: commentData.body,
      created_utc: commentData.created_utc,
      score: commentData.score,
      permalink: commentData.permalink,
      link_id: commentData.link_id,
      parent_id: commentData.parent_id,
      depth: commentData.depth || 0,
      replies: commentData.replies?.data?.children?.map((reply: any) =>
        this.parseComment(reply.data),
      ),
    };
  }

  /**
   * Преобразовать post ID в fullname
   */
  static toPostFullname(id: string): string {
    return `t3_${id}`;
  }

  /**
   * Преобразовать comment ID в fullname
   */
  static toCommentFullname(id: string): string {
    return `t1_${id}`;
  }

  /**
   * Извлечь ID из fullname
   */
  static fromFullname(fullname: string): string {
    return fullname.substring(3); // убираем префикс типа "t3_"
  }

  /**
   * Определить тип объекта по fullname
   */
  static getTypeFromFullname(fullname: string): string {
    const prefix = fullname.substring(0, 3);
    const typeMap: Record<string, string> = {
      't1_': 'Comment',
      't2_': 'Account',
      't3_': 'Link',
      't4_': 'Message',
      't5_': 'Subreddit',
      't6_': 'Award',
    };
    return typeMap[prefix] || 'Unknown';
  }

  /**
   * Execute Reddit API calls based on structured call description
   */
  async executeApiCall(call: any): Promise<{ posts: any[] }> {
    const { method, subreddit, params } = call;
    const { limit = 25, t: timeframe, q: query, sort, g: location } = params || {};

    let result: { posts: any[] } = { posts: [] };

    switch (method) {
      case 'getHot':
        const hotData = await this.getHot(subreddit, { limit, g: location });
        result.posts = hotData.data.children.map(child => this.parsePost(child.data));
        break;

      case 'getNew':
        const newData = await this.getNew(subreddit, { limit });
        result.posts = newData.data.children.map(child => this.parsePost(child.data));
        break;

      case 'getTop':
        const topData = await this.getTop(subreddit, { limit, t: timeframe });
        result.posts = topData.data.children.map(child => this.parsePost(child.data));
        break;

      case 'getControversial':
        const controversialData = await this.getControversial(subreddit, { limit, t: timeframe });
        result.posts = controversialData.data.children.map(child => this.parsePost(child.data));
        break;

      case 'getRising':
        const risingData = await this.getRising(subreddit, { limit });
        result.posts = risingData.data.children.map(child => this.parsePost(child.data));
        break;

      case 'search':
        const searchData = await this.search(query, subreddit, { 
          limit, 
          sort, 
          t: timeframe 
        });
        result.posts = searchData.data.children.map(child => this.parsePost(child.data));
        break;

      default:
        throw new Error(`Unknown Reddit method: ${method}`);
    }

    return result;
  }
} 