import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SourceType } from '@prisma/client';
import { withRetry } from '@src/common/utils';
import * as cheerio from 'cheerio';
import async from 'async';
import { ParsingService } from '@src/parsing/parsing.service';
import Parser from 'rss-parser';

@Injectable()
export class RssHubService {
  baseUrl;
  private readonly logger = new Logger(RssHubService.name);
  constructor(private readonly configService: ConfigService) {
    this.baseUrl = this.configService.get('RSSHUB_URL');
  }

  async getNamespaces() {
    const response = await withRetry({
      operation: () => fetch(`${this.baseUrl}/api/namespace`),
    });
    return response.json();
  }

  map(url: string) {
    const map = {
      'telegram.me': 't.me',
      'twitter.com': 'x.com',
    };

    return map[url] || url;
  }

  async getNamespace(url: string) {
    const namespaces = await this.getNamespaces();
    try {
      const baseUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
      let hostname = baseUrl.hostname;
      if (hostname.startsWith('www.')) {
        hostname = hostname.slice(4);
      }
      const mappedUrl = this.map(hostname);

      const namespaceKey = Object.keys(namespaces).find((key) => {
        const namespace = namespaces[key];
        return mappedUrl.includes(namespace.url);
      });
      return namespaceKey ? { ...namespaces[namespaceKey], namespaceKey } : undefined;
    } catch (error) {
      this.logger.error(`Error checking if RSSHub supports ${url}`);
      return undefined;
    }
  }

  async getSupportedNamespace(url: string) {
    const namespace = await this.getNamespace(url);
    if (!namespace) {
      return undefined;
    }

    const supportedConfigs = ['github.com'];

    if (supportedConfigs.includes(namespace.url)) {
      return namespace;
    }

    const routes = namespace.routes;
    const filteredRoutesKeys = Object.keys(routes).filter((route) => {
      const configs = routes[route]?.features?.requireConfig;

      if (configs && configs.length > 0) {
        return configs.every((config) => !config.optional);
      }
      return true;
    });

    const filteredRoutes = {};

    for (const key of filteredRoutesKeys) {
      filteredRoutes[key] = routes[key];
    }

    namespace.routes = filteredRoutes;

    return filteredRoutesKeys.length > 0 ? namespace : undefined;
  }

  isEqualDomain(url: string, domain: string) {
    return (
      url.startsWith(`https://${domain}`) ||
      url.startsWith(`http://${domain}`) ||
      url.startsWith(`http://www.${domain}`) ||
      url.startsWith(`https://www.${domain}`)
    );
  }

  async isParsableRss(url: string): Promise<boolean> {
    const parser = new Parser({});
    try {
      const feed = await parser.parseURL(url);
      const items = feed.items;
      return items.length > 2;
    } catch (err) {
      return false;
    }
  }

  async validateUrl(url: string): Promise<{
    sourceType: SourceType | null;
    finalUrl: string;
    namespace?: any;
  }> {
    const lowerUrl = url.startsWith('http') ? url.toLowerCase() : `https://${url.toLowerCase()}`;

    if (this.isEqualDomain(lowerUrl, 'reddit.com')) {
      return {
        sourceType: SourceType.REDDIT,
        finalUrl: lowerUrl.endsWith('/') ? lowerUrl.slice(0, -1) : lowerUrl,
      };
    }

    const finalUrl = await this.resolveFinalUrl(lowerUrl);

    const namespace = await this.getSupportedNamespace(finalUrl);

    if (namespace) {
      return {
        sourceType: SourceType.RSSHUB,
        finalUrl,
        namespace,
      };
    }

    const rssUrl = await this.discoverRss(finalUrl);

    if (rssUrl) {
      const finalRssUrl = Array.isArray(rssUrl) ? rssUrl[0] : rssUrl;
      const isParsable = await this.isParsableRss(finalRssUrl);
      if (isParsable) {
        return {
          sourceType: SourceType.RSS,
          finalUrl: finalRssUrl,
        };
      }
    }

    return {
      sourceType: null,
      finalUrl,
    };
  }

  private fetchWithTimeout = (url: string, init: RequestInit = {}) =>
    fetch(url, { ...init, redirect: 'follow' });

  /** 0️⃣ быстрая проверка тела/типа */
  private looksLikeFeed(text: string) {
    return text.includes('<rss') || text.includes('<feed');
  }

  private async isValidFeed(url: string): Promise<boolean> {
    try {
      /* HEAD — дёшево */
      const head = await this.fetchWithTimeout(url, { method: 'HEAD' });
      const ct = head.headers.get('content-type') ?? '';
      if (ct.includes('xml') || ct.includes('rss') || ct.includes('atom')) return true;
    } catch {
      /* fall through */
    }

    try {
      /* GET — если HEAD не помог */
      const res = await this.fetchWithTimeout(url, { method: 'GET' });
      const text = await res.text();
      return this.looksLikeFeed(text);
    } catch {
      return false;
    }
  }

  /** ✨ НОВОЕ: перед discovery разворачиваем редирект и берём финальный URL */
  private async resolveFinalUrl(raw: string): Promise<string> {
    try {
      const res = await this.fetchWithTimeout(raw, { method: 'GET' });
      return res.url || raw; // res.url — после redirect-follow
    } catch {
      return raw; // если сеть упала — работаем с исходным
    }
  }

  /**
   * Универсальный поиск RSS-ленты.
   * @param siteUrl    URL сайта или RSS.
   * @param returnAll  true → вернуть все найденные ленты.
   */
  async discoverRss(siteUrl: string, returnAll = false): Promise<string | string[] | null> {
    /** ──➤ Шаг R: сначала берём финальный адрес после редиректа */
    const finalUrl = await this.resolveFinalUrl(siteUrl);

    let root: URL;
    try {
      root = new URL(finalUrl);
    } catch {
      return null;
    }

    /** ──➤ 0. Если нам уже дали RSS — отдаём мгновенно */
    if (await this.isValidFeed(root.toString())) {
      return returnAll ? [root.toString()] : root.toString();
    }

    const candidates: Set<string> = new Set();

    /** 1️⃣ <link rel="alternate"> в <head> */
    try {
      const html = await this.fetchWithTimeout(root.toString()).then((r) => r.text());
      const $ = cheerio.load(html);
      $('link[rel="alternate"]').each((_, el) => {
        const type = ($(el).attr('type') || '').toLowerCase();
        const href = $(el).attr('href');
        if (href && (type.includes('rss') || type.includes('atom'))) {
          try {
            candidates.add(new URL(href, root).toString());
          } catch {
            /* skip */
          }
        }
      });
    } catch {
      /* главная недоступна — не беда */
    }

    const COMMON_FEED_PATHS = [
      '/feed',
      '/feed.xml',
      '/rss',
      '/rss.xml',
      '/atom',
      '/atom.xml',
      '/index.xml',
      '/feeds/posts/default', // Blogger
      '/?feed=rss2', // WordPress
      '/?format=feed&type=rss', // Joomla/Drupal
    ];

    /** 2️⃣ Популярные статичные пути */
    for (const p of COMMON_FEED_PATHS) {
      try {
        candidates.add(new URL(p, root).toString());
      } catch {
        /* skip */
      }
    }

    if (!candidates.size) return null;

    const found: string[] = [];

    /** 3️⃣ Проверяем кандидатов параллельно (async.mapLimit) */
    await async.mapLimit(Array.from(candidates), 5, async (rssUrl) => {
      try {
        if (await this.isValidFeed(rssUrl)) {
          found.push(rssUrl);
          if (!returnAll) {
            return;
          }
        }
      } catch (err) {
        return;
      }
    });

    if (!found.length) return null;
    return returnAll ? found : found[0];
  }
}
