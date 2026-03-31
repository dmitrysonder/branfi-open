import { Injectable, Logger } from '@nestjs/common';
import async from 'async';
import { AIService } from '@src/ai/ai.service';
import { ContentService } from '@src/content/content.service';
import { ParsedArticle, ParseSourceOptions } from '@src/parsing/parsing.types';
import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import Parser from 'rss-parser';

@Injectable()
export class ParsingService {
  private readonly logger = new Logger(ParsingService.name);
  private parser: Parser;

  constructor(
    private readonly content: ContentService,
    private readonly ai: AIService,
  ) {
    this.parser = new Parser({});
  }

  async parse({
    url,
    since,
    justCheck,
  }: {
    url: string;
    since?: string;
    justCheck?: boolean;
  }): Promise<ParsedArticle[]> {
    try {
      const feed = await this.parser.parseURL(url);
      const items = feed.items;
      if (justCheck) {
        return items.map((item) => ({
          title: item.title || '',
          url: item.link || '',
          content: '',
          timestamp: item.isoDate ? new Date(item.isoDate) : new Date(),
        }));
      }
      const results: ParsedArticle[] = [];
      const sinceDate = since ? new Date(since) : undefined;

      await async.mapLimit(
        items,
        10, // concurrency limit
        async (item) => {
          if (!item.link || !item.title) return;
          const timestamp = item.isoDate ? new Date(item.isoDate) : new Date();

          if (sinceDate && timestamp < sinceDate) {
            return;
          }

          let content = '';
          try {
            if (item.link) {
              const res = await fetch(item.link, { redirect: 'follow' });
              const finalUrl = res.url || item.link;
              const html = await res.text();
              const dom = new JSDOM(html, { url: finalUrl });
              const reader = new Readability(dom.window.document);
              const article = reader.parse();
              if (article?.textContent) {
                content = item.content + '\nLink content: ' + this.cleanText(article.textContent);
              } else {
                content = item.content;
              }
            } else {
              content = item.content;
            }
          } catch (err) {
            this.logger.warn(`Failed to fetch content for ${item.link}`);
          }

          if (content) {
            results.push({
              title: item.title as string,
              url: item.link,
              content,
              timestamp: item.isoDate ? new Date(item.isoDate) : new Date(),
            });
          }
        },
      );
      return results;
    } catch (error) {
      this.logger.error(`Failed to parse RSS ${url}:`, error);
      return [];
    }
  }

  async parseSource({ url, since }: ParseSourceOptions) {
    const [articles, source] = await Promise.all([
      this.parse({ url, since }),
      this.content.getSourceByUrl(url),
    ]);

    if (!source) {
      return;
    }

    const [, topics] = await Promise.all([
      this.content.createMultipleArticles(
        articles.map((a) => ({
          ...a,
          sourceId: source.id,
        })),
      ),
      this.content.getTopicsBySource(source.id),
    ]);

    await Promise.all([
      this.content.linkArticlesToTopics(
        topics.map((t) => t.topicId),
        source.id,
      ),
      articles.length
        ? this.content.updateSource(source.id, {
            lastParsed: new Date(),
          })
        : Promise.resolve(),
    ]);
  }

  private cleanText(text: string): string {
    if (!text) return '';
    return text.replace(/\s+/g, ' ').trim();
  }
}
