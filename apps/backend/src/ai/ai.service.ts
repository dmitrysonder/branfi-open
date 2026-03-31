import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OpenAI } from 'openai';
import { InjectQueue } from '@nestjs/bullmq';
import { EJobNames, EQueueNames } from '@src/jobs/types';
import { Queue, QueueEvents, FlowProducer } from 'bullmq';
import { systemPrompts, mainTools } from '@src/texts/prompts';
import { ContentService } from '@src/content/content.service';
import { UsersService } from '@src/users/users.service';
import { getUIByLang } from '@src/texts/ui';
import { RedisService } from '@src/redis/redis.service';
import { SourceType, User, Plan, Article, Source } from '@prisma/client';
import { smartChunkData, trimMessagesToFit } from '@src/ai/ai.utils';
import { UsageService } from '@src/usage/usage.service';
import { EModelNames, EAiRequestType } from '@src/ai/ai.types';
import * as _ from 'lodash';
import { splitMessage, withRetry } from '@src/common/utils';
import { RssHubService } from '@src/rsshub/rsshub.service';
import { RedditService } from '@src/external/reddit.service';
import * as async from 'async';
import { isRssFeedWorking } from '@src/parsing/parsing.utils';

@Injectable()
export class AIService {
  private readonly openai: OpenAI;
  private readonly perplexity: OpenAI;
  private readonly logger = new Logger(AIService.name);
  public readonly events: QueueEvents;

  constructor(
    private readonly configService: ConfigService,
    @InjectQueue(EQueueNames.AI) readonly aiQueue: Queue,
    @InjectQueue(EQueueNames.CUSTOM_NEWS) readonly customNewsQueue: Queue,
    @InjectQueue(EQueueNames.SEND_DIGEST_QUEUE) readonly sendDigestQueue: Queue,
    @InjectQueue(EQueueNames.TG) private readonly tgQueue: Queue,
    private readonly content: ContentService,
    private readonly users: UsersService,
    private readonly redis: RedisService,
    private readonly usage: UsageService,
    private readonly rssHubService: RssHubService,
    private readonly redditService: RedditService,
    private readonly flowProducer: FlowProducer,
  ) {
    this.events = new QueueEvents(EQueueNames.AI, {
      connection: {
        host: this.configService.get('REDIS_HOST'),
        port: Number(this.configService.get('REDIS_PORT')),
      },
    });
    this.openai = new OpenAI({
      apiKey: this.configService.get('OPENAI_API_KEY'),
    });
    this.perplexity = new OpenAI({
      apiKey: this.configService.get('PERPLEXITY_KEY'),
      baseURL: 'https://api.perplexity.ai',
    });
  }

  async getResponse({
    prompt,
    messages,
    systemPrompt,
    model,
    userId,
  }: {
    prompt: string;
    messages: any[];
    systemPrompt?: string;
    model?: string;
    userId: string;
  }): Promise<any> {
    const job = await this.aiQueue.add(
      EJobNames.GENERATE_RESPONSE,
      {
        prompt: prompt,
        messages,
        systemPrompt,
        model,
        userId,
      },
      {
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
    return await job.waitUntilFinished(this.events);
  }

  async generateResponse({
    prompt,
    messages,
    systemPrompt,
    model,
    format,
    temperature,
    userId,
    requestType,
    tools,
    toolChoice,
    raw = false,
    alwaysPremium,
    perplexityOptions,
  }: {
    prompt?: string;
    messages: any[];
    systemPrompt?: string;
    model: EModelNames;
    format?: any;
    temperature?: number;
    userId?: string;
    requestType: EAiRequestType;
    tools?: any[];
    toolChoice?: any;
    raw?: boolean;
    alwaysPremium?: boolean;
    perplexityOptions?: {
      search_after_date_filter?: string;
      web_search_options?: {
        search_context_size?: 'high' | 'low' | 'medium';
      };
    };
  }): Promise<any | null> {
    // ---------------- Select client/model based on plan & daily limit ----------------
    const DAILY_LIMIT_USD = 0.25;

    // Client and model that will be used for this request
    let openaiClient: OpenAI = model === EModelNames.sonar ? this.perplexity : this.openai;
    let selectedModel: EModelNames = model;

    if (userId && !alwaysPremium) {
      try {
        const user = await this.users.findOne(userId);

        const isFreePlan = user?.plan === Plan.FREE;

        // Calculate current UTC window start for spending calculation
        const now = new Date();
        const planStart = user?.planStartsAt || now;
        const WINDOW_MS = 24 * 60 * 60 * 1000; // 24h
        const elapsedMs = Math.max(0, now.getTime() - planStart.getTime());
        const windowIndex = Math.floor(elapsedMs / WINDOW_MS);
        const windowStart = new Date(planStart.getTime() + windowIndex * WINDOW_MS);

        const spentUsd = await this.usage.getTotalUsdForUser(userId, windowStart);

        const isLimitExceeded = spentUsd >= DAILY_LIMIT_USD;

        if (isFreePlan || isLimitExceeded) {
          selectedModel = EModelNames.gpt_4_1_nano;
          openaiClient = this.openai;
        }
      } catch (err) {
        // Non-critical – log and continue with default client/model
        this.logger.warn(`Plan/limit check failed: ${err.message}`);
      }
    }

    try {
      const messagesArray = [
        ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
        ...messages,
        ...(prompt ? [{ role: 'user', content: prompt }] : []),
      ];

      const safeMessages = trimMessagesToFit(messagesArray, selectedModel);

      const completion = await withRetry({
        operation: async () => {
          const compl = await openaiClient.chat.completions.create({
            model: selectedModel,
            messages: safeMessages,
            response_format: format,
            temperature,
            ...(tools ? { tools, tool_choice: toolChoice } : {}),
            ...(perplexityOptions || {}),
          });

          if (userId) {
            this.usage.recordUsage({
              userId,
              requestType,
              model: selectedModel,
              tokensIn: compl?.usage?.prompt_tokens || 0,
              tokensOut: compl?.usage?.completion_tokens || 0,
            });
          }

          return compl;
        },
      });

      // Persist usage if possible

      const assistantMessage = completion.choices[0]?.message;

      if (raw) {
        return assistantMessage;
      }

      const content = assistantMessage?.content;

      if (format?.type === 'json_object') {
        return JSON.parse(content || '{}');
      } else {
        return content || '';
      }
    } catch (error) {
      this.logger.error(error);
      return null;
    }
  }

  async processUserMessage({ chatId, userMessage }: { chatId: string; userMessage: string }) {
    try {
      // 1. Retrieve previous messages history
      const [pastMessages, user] = await Promise.all([
        this.redis.getMessages(chatId),
        this.users.findByTelegramIdWithTopics(chatId),
      ]);

      if (!user) {
        this.logger.warn(`User not found for chatId: ${chatId}`);
        return;
      }

      if (user.plan === Plan.FREE) {
        await this.send({
          chatId,
          response: getUIByLang(user.lang).SUBSCRIPTION.PAYWALL,
          saveHistory: false,
        });
        return;
      }

      const topics = user.topics.map((t) => t.topic);

      // 3. Build system prompt
      const systemPrompt = systemPrompts.main(topics);

      const assistantMessage: any = await this.generateResponse({
        prompt: userMessage,
        messages: pastMessages,
        systemPrompt,
        model: EModelNames.gpt_4_1_nano,
        tools: mainTools,
        toolChoice: 'auto',
        userId: user.id,
        raw: true,
        requestType: EAiRequestType.main_recognition,
      });

      const messagesOpenAI: any[] = [
        { role: 'system', content: systemPrompt },
        ...pastMessages,
        { role: 'user', content: userMessage },
      ];

      // 6. If the model decided to call a tool/function
      if (assistantMessage?.tool_calls?.length) {
        // Append the assistant tool call message to messages array (single entry containing all calls)
        messagesOpenAI.push({ role: 'assistant', tool_calls: assistantMessage.tool_calls });

        // Iterate through tool calls, execute and add results
        for (const toolCall of assistantMessage.tool_calls) {
          const name = toolCall.function?.name;
          this.logger.log(name, 'function called');
          let args: any = {};
          try {
            args = JSON.parse(toolCall.function?.arguments || '{}');
          } catch (err) {
            this.logger.warn(`Failed to parse arguments for tool ${name}`);
          }

          let toolResult = '';
          switch (name) {
            case 'getNews':
              toolResult = await this._tool_getNews(user, args, userMessage);
              break;
            case 'getCustomNews':
              toolResult = await this._tool_getCustomNews(user, args);
              break;
            default:
              this.logger.warn(`Unknown tool call: ${name}`);
          }

          // Push the tool result so the model can craft final answer
          messagesOpenAI.push({
            role: 'tool',
            name,
            tool_call_id: toolCall.id,
            content: toolResult || 'OK',
          });
        }

        // 7. Second model call with tool results
        const assistantMessage2: any = await this.generateResponse({
          messages: messagesOpenAI,
          model: EModelNames.gpt_4_1_nano,
          userId: user.id,
          raw: true,
          requestType: EAiRequestType.main_recognition,
        });

        // Replace assistantMessage with the refined answer
        if (assistantMessage2) {
          // Remove possible duplicate content entries
          const finalContent = assistantMessage2.content || '';
          if (finalContent) {
            await this.send({
              chatId,
              userMessage,
              response: finalContent,
              saveHistory: true,
            });
          }
          return;
        }
      }

      // 8. Send final assistant message to user (no tool calls case)
      const noToolCallsMessage = assistantMessage?.content || '';
      if (noToolCallsMessage) {
        await this.send({
          chatId,
          userMessage,
          response: noToolCallsMessage,
          saveHistory: true,
        });
        return;
      }
    } catch (error) {
      this.logger.error('Error processing user message:', error);
    }
  }

  private parseFreeAssistantMessage(message: string) {
    const funcRegex = /(\w+)\s*\(\s*([^)]*)\s*\)/g;

    for (const match of message.matchAll(funcRegex)) {
      const functionName = match[1];
      const argsString = match[2].trim();
      const argsObject = {};

      if (!argsString) {
        return { functionName, args: argsObject };
      }

      // Сначала пытаемся парсить аргументы в виде ключ: значение
      const argRegex = /(\w+)\s*:\s*("[^"]*"|\[[^\]]*\]|\{[^}]*\}|\d+|true|false|null)/g;
      const keyValueMatches = [...argsString.matchAll(argRegex)];

      if (keyValueMatches.length > 0) {
        // Если нашли аргументы в формате ключ: значение
        for (const argMatch of keyValueMatches) {
          const key = argMatch[1];
          let value = argMatch[2];

          try {
            value = JSON.parse(value);
          } catch {
            value = value.replace(/^"|"$/g, '');
          }

          argsObject[key] = value;
        }
      } else {
        // Если не нашли аргументы в формате ключ: значение, пытаемся парсить позиционные аргументы
        try {
          // Пытаемся распарсить как JSON массив или отдельные значения через запятую
          let parsedArgs;

          // Если аргумент в кавычках - это строка
          if (argsString.startsWith('"') && argsString.endsWith('"')) {
            parsedArgs = [JSON.parse(argsString)];
          } else if (argsString.startsWith('[') && argsString.endsWith(']')) {
            // Если это массив
            parsedArgs = JSON.parse(argsString);
          } else {
            // Пытаемся разделить по запятым и парсить каждый элемент
            const parts = argsString.split(',').map((part) => part.trim());
            parsedArgs = parts.map((part) => {
              try {
                return JSON.parse(part);
              } catch {
                // Если не удалось парсить как JSON, возвращаем как строку без кавычек
                return part.replace(/^"|"$/g, '');
              }
            });
          }

          // Сопоставляем позиционные аргументы с ожидаемыми параметрами функции
          switch (functionName) {
            case 'getCustomNews':
              if (parsedArgs.length > 0) {
                argsObject['prompt'] = parsedArgs[0];
              }
              break;
            case 'getNews':
              if (parsedArgs.length > 0) {
                argsObject['topicIds'] = Array.isArray(parsedArgs[0])
                  ? parsedArgs[0]
                  : [parsedArgs[0]];
              }
              break;
            default:
              // Для неизвестных функций просто нумеруем аргументы
              parsedArgs.forEach((arg, index) => {
                argsObject[`arg${index}`] = arg;
              });
          }
        } catch (error) {
          this.logger.warn(
            `Failed to parse positional arguments for function ${functionName}: ${argsString}`,
          );
        }
      }

      return {
        functionName,
        args: argsObject,
      };
    }

    return null;
  }

  // ===== Tool stub implementations =====
  private async _tool_getNews(user: User, args: any, userMessage?: string): Promise<string> {
    let { topicIds } = args || {};
    topicIds =
      topicIds && topicIds.length
        ? topicIds
        : (await this.content.getTopicsByUserId(user.id)).map((t) => t.id);

    for (const topicId of topicIds) {
      try {
        await this.getNews({ user, topicId, userMessage });
      } catch (err) {
        this.logger.error('Error queueing getNews job', err);
      }
    }

    return 'Queued getNews jobs';
  }

  private async _tool_getCustomNews(user: User, args: any): Promise<string> {
    const prompt = args?.prompt || '';
    try {
      await this.getCustomNews({ user, prompt });
      return 'Queued getCustomNews jobs';
    } catch (err) {
      this.logger.error('Error queueing getCustomNews job', err);
      return 'Error queueing getCustomNews job';
    }
  }

  async getCustomNews({ user, prompt }: { user: User; prompt: string }): Promise<void> {
    await this.customNewsQueue.add(
      EJobNames.GET_CUSTOM_NEWS,
      {
        user,
        prompt,
      },
      {
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
  }

  private formatDateToMDY(date: Date) {
    const month = date.getMonth() + 1; // месяцы от 0 до 11
    const day = date.getDate();
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }

  async getArbitraryNews({
    user,
    prompt,
    since,
  }: {
    user: User;
    prompt: string;
    since?: Date | null;
  }): Promise<string> {
    const sinceDate = since ? since : new Date(Date.now() - 1000 * 60 * 60 * 24 * 30);
    const formattedDate = this.formatDateToMDY(sinceDate);
    const response = await this.generateResponse({
      prompt,
      messages: [],
      systemPrompt: systemPrompts.internetSearch,
      model: EModelNames.sonar,
      userId: user.id,
      requestType: EAiRequestType.custom_news,
      perplexityOptions: {
        search_after_date_filter: formattedDate,
        web_search_options: {
          search_context_size: 'low',
        },
      },
    });

    let finalDigest = '';

    const parsedResponse = JSON.parse(response);

    if (Array.isArray(parsedResponse)) {
      for (const item of parsedResponse) {
        finalDigest += `${item.summary}\n\n`;
      }
    } else if (parsedResponse.summary) {
      finalDigest = parsedResponse.summary;
    } else {
      finalDigest = parsedResponse;
    }

    if (finalDigest.length === 0) {
      return '';
    }
    return finalDigest ? `🧠 Perplexity:\n\n${finalDigest}` : '';
  }

  async generateCustomNews({ user, prompt }: { user: User; prompt: string }): Promise<void> {
    const response = await this.getArbitraryNews({ user, prompt });

    await this.send({
      chatId: user.telegramId,
      response,
      saveHistory: true,
    });
  }

  /**
   * Queue news digest generation for the given user/topic.
   * This method creates a flow with parsing jobs as children and digest as parent.
   * Parsing jobs run first, then digest runs only after all parsing is complete.
   */
  async getNews({
    user,
    topicId,
    prompt,
    period,
    userMessage,
  }: {
    user: User;
    topicId: string;
    prompt?: string;
    period?: string;
    userMessage?: string;
  }): Promise<void> {
    // Get topic with sources
    const topic = await this.content.getTopicById(topicId);
    if (!topic) {
      this.logger.warn(`Topic ${topicId} not found`);
      return;
    }

    // Create parsing jobs for all topic sources
    const childJobs = topic.sources
      .filter((s) => s.source.type !== SourceType.REDDIT)
      .map((ts) => {
        return {
          name: EJobNames.PARSE_SOURCE,
          queueName: EQueueNames.PARSING,
          data: {
            url: ts.source.url,
            since: ts.source.lastParsed,
            userId: user.id,
          },
          opts: {
            removeOnComplete: true,
            removeOnFail: true,
            jobId: ts.source.id,
          },
        } as const;
      });

    // Create flow with parsing jobs as children and digest as parent
    await this.flowProducer.add({
      name: EJobNames.SEND_DIGEST,
      queueName: EQueueNames.SEND_DIGEST_QUEUE,
      data: {
        user,
        topicId,
        prompt,
        period,
        userMessage,
      },
      opts: {
        removeOnComplete: true,
        removeOnFail: true,
        jobId: `${topicId}:${user.id}:digest:${Date.now()}`,
      },
      children: childJobs,
    });
  }

  async getUrlsFromText(text: string): Promise<string[]> {
    const response = await this.generateResponse({
      prompt: text,
      messages: [],
      systemPrompt: systemPrompts.urlDetector,
      model: EModelNames.gpt_4_1_nano,
      requestType: EAiRequestType.url_detector,
      format: { type: 'json_object' },
    });

    if (response?.urls && Array.isArray(response.urls)) {
      return response.urls;
    }

    return response;
  }

  /**
   * Helper to query all external providers in parallel.
   */
  async getExternalContent({
    sources,
    prompt,
    user,
    topicId,
    languageCode,
    since,
  }: {
    sources: Source[];
    prompt: string;
    user: User;
    topicId: string;
    languageCode: string;
    since: Date;
  }): Promise<{ externalContent: string; articlesScanned: number }> {
    const redditSources = sources.filter((s) => s.type === SourceType.REDDIT);

    if (!redditSources.length) {
      return {
        externalContent: '',
        articlesScanned: 0,
      };
    }

    try {
      const redditDigest = await this.getRedditDigest({
        sources: redditSources,
        prompt,
        user,
        topicId,
        languageCode,
        since,
      });
      if (redditDigest) {
        return redditDigest;
      }
    } catch (error) {
      this.logger.error('Error getting Reddit digest:', error);
    }

    return {
      externalContent: '',
      articlesScanned: 0,
    };
  }

  async getLanguageCode({
    topicPrompt,
    usersPrompt,
    user,
  }: {
    topicPrompt: string;
    usersPrompt?: string;
    user: User;
  }): Promise<string> {
    const response = await this.generateResponse({
      prompt: `1. ${topicPrompt}\n\n2. ${usersPrompt}`,
      messages: [],
      systemPrompt: systemPrompts.languageDetection,
      model: EModelNames.gpt_4_1_nano,
      userId: user.id,
      requestType: EAiRequestType.language_detection,
    });

    const languageCodes = [
      'en',
      'ru',
      'es',
      'fr',
      'de',
      'it',
      'pt',
      'zh',
      'ja',
      'ko',
      'ar',
      'hi',
      'tr',
      'pl',
      'nl',
      'sv',
      'da',
      'no',
      'fi',
      'cs',
      'sk',
      'hu',
      'ro',
      'bg',
      'hr',
      'sl',
      'et',
      'lv',
      'lt',
      'mt',
      'el',
      'cy',
    ];
    if (languageCodes.includes(response)) {
      return response;
    }

    return user.lang;
  }

  /**
   * Generate Reddit digest based on sources and user prompt
   */
  async getRedditDigest({
    sources,
    prompt,
    user,
    topicId,
    languageCode,
    since,
  }: {
    sources: Source[];
    prompt: string;
    user: User;
    topicId: string;
    languageCode: string;
    since: Date;
  }): Promise<{ externalContent: string; articlesScanned: number }> {
    try {
      // Extract subreddit names from sources
      const subreddits = sources
        .map((source) => {
          if (source.url.includes('reddit.com/r/')) {
            // Extract subreddit name from URL like https://reddit.com/r/technology
            const match = source.url.match(/reddit\.com\/r\/([^\/\?]+)/);
            return match ? match[1] : null;
          } else if (
            source.url === 'https://reddit.com' ||
            source.url === 'https://www.reddit.com' ||
            source.url === 'http://reddit.com' ||
            source.url === 'http://www.reddit.com' ||
            source.url === 'reddit.com' ||
            source.url === 'www.reddit.com'
          ) {
            // Global Reddit search
            return null;
          }
          return null;
        })
        .filter(Boolean);

      // 1. Analyze user prompt to determine what Reddit API calls to make
      const input = `Subreddits: ${JSON.stringify(subreddits.length ? subreddits : ['global'])}\nUser prompt: ${prompt}\nGive posts published after ${since?.toISOString()} Now: ${new Date().toISOString()}`;
      const analysis = await this.generateResponse({
        prompt: input,
        messages: [],
        systemPrompt: systemPrompts.redditAnalyzer,
        model: EModelNames.gpt_4o_mini,
        userId: user.id,
        format: { type: 'json_object' },
        alwaysPremium: true,
        requestType: EAiRequestType.reddit_sources,
      });

      if (!analysis?.groups?.length) {
        return {
          externalContent: '',
          articlesScanned: 0,
        };
      }

      // 2. Execute API calls in groups (parallel groups, sequential within groups)
      const allData: any[] = [];

      await Promise.all(
        analysis.groups.map(async (group: any) => {
          const groupData: any[] = [];

          // Execute calls within group sequentially
          for (const call of group.calls) {
            try {
              const result = await this.redditService.executeApiCall(call);
              if (result.posts) {
                groupData.push(...result.posts);
              }
            } catch (error) {
              this.logger.error(`Error executing Reddit API call:`, error);
            }
          }

          allData.push(...groupData);
        }),
      );

      if (allData.length === 0) {
        return {
          externalContent: '',
          articlesScanned: 0,
        };
      }

      const sinceTimestamp = since.getTime() / 1000;

      // Deduplicate posts already sent
      const unsentPosts: {
        postId: string;
        title: string;
        content: string;
        url: string;
        subreddit: string;
        createdAtUtc: number;
      }[] = [];
      await async.eachLimit(allData, 10, async (post) => {
        const articleId = post.permalink;
        const alreadySent = await this.redis.isArticleSent({
          userId: user.id,
          topicId,
          articleId,
        });
        if (!alreadySent && post.created_utc > sinceTimestamp) {
          unsentPosts.push({
            postId: articleId,
            title: post.title,
            content: post.selftext,
            url: post.url,
            subreddit: post.subreddit,
            createdAtUtc: post.created_utc,
          });
        }
      });

      if (unsentPosts.length === 0) {
        return {
          externalContent: '',
          articlesScanned: 0,
        };
      }

      // 3. Process data in chunks like in sendDigest
      const userPrompt = `User's original prompt: "${prompt}"`;
      const chunks = smartChunkData({
        items: unsentPosts,
        model: EModelNames.gpt_4o_mini,
        systemPrompt: systemPrompts.redditChunkDigest(languageCode),
        userPrompt,
        outputMargin: 2000, // less for reddit digests
        jsonOverheadPerItem: 80, // more for reddit posts
      });
      const redditDigests: { summary: string; subreddit: string; postId: string }[] = [];

      await async.eachLimit(chunks, 5, async (chunk) => {
        const chunkDigest = await this.generateResponse({
          prompt: `User's instruction: "${prompt}"
Reddit posts: ${JSON.stringify(chunk)}`,
          messages: [],
          systemPrompt: systemPrompts.redditChunkDigest(languageCode),
          model: EModelNames.gpt_4o_mini,
          userId: user.id,
          format: { type: 'json_object' },
          requestType: EAiRequestType.reddit_digest,
        });

        if (chunkDigest?.length) {
          for (const item of chunkDigest) {
            if (item.summary) {
              redditDigests.push({
                summary: item.summary,
                subreddit: item.subreddit,
                postId: item.postId,
              });
            }
          }
        }

        if (chunkDigest?.summaries?.length) {
          for (const item of chunkDigest.summaries) {
            if (item.summary) {
              redditDigests.push({
                summary: item.summary,
                subreddit: item.subreddit,
                postId: item.postId,
              });
            }
          }
        }

        if (chunkDigest.summary) {
          if (Array.isArray(chunkDigest.summary)) {
            for (const item of chunkDigest.summary) {
              if (item.summary) {
                redditDigests.push({
                  summary: item.summary,
                  subreddit: item.subreddit,
                  postId: item.postId,
                });
              }
            }
          } else {
            redditDigests.push({
              summary: chunkDigest.summary,
              subreddit: chunkDigest.subreddit,
              postId: chunkDigest.postId,
            });
          }
        }
      });

      if (redditDigests.length === 0 || !redditDigests) {
        return {
          externalContent: '',
          articlesScanned: unsentPosts.length,
        };
      }

      const groupedBySubreddit = _.groupBy(redditDigests, 'subreddit');

      const finalDigest = Object.entries(groupedBySubreddit).map(([subreddit, summaries]) => {
        if (!subreddit) {
          return '';
        }
        return `**r/${subreddit}**\n\n${summaries.map((s) => s.summary).join('\n\n')}`;
      });

      // Mark these posts as sent
      await async.eachLimit(redditDigests, 30, async (post) => {
        await this.redis.markArticleSent({
          userId: user.id,
          topicId,
          articleId: post.postId,
        });
      });

      return {
        externalContent: finalDigest.filter(Boolean).join('\n\n'),
        articlesScanned: unsentPosts.length,
      };
    } catch (error) {
      this.logger.error('Error in getRedditDigest:', error);
      return {
        externalContent: '',
        articlesScanned: 0,
      };
    }
  }

  async sendNoNewsMessage(telegramId: string, lang: string, processedCount: number) {
    return this.send({
      chatId: telegramId,
      response: getUIByLang(lang).NEWS.NO_NEWS(processedCount),
      saveHistory: false,
    });
  }

  async send({
    chatId,
    userMessage,
    response,
    saveHistory = false,
    options,
  }: {
    chatId: string;
    userMessage?: string;
    response: string;
    saveHistory?: boolean;
    options?: any;
  }) {
    const splitResponse = splitMessage(response);
    const jobs: string[] = [];
    for (const responsePart of splitResponse) {
      const job = await this.tgQueue.add(
        EJobNames.SEND_MESSAGE,
        {
          chatId,
          userMessage,
          response: responsePart,
          saveHistory,
          options,
        },
        { delay: 0, removeOnComplete: true, removeOnFail: true },
      );
      if (job?.id) {
        jobs.push(job.id);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    return jobs;
  }

  async getTopicName(prompt: string, topics: string[], userId: string): Promise<string> {
    return await this.generateResponse({
      prompt,
      systemPrompt: systemPrompts.getTopicName(topics),
      messages: [],
      model: EModelNames.gpt_4_1_nano,
      userId,
      alwaysPremium: true,
      requestType: EAiRequestType.topic_name,
    });
  }

  async validateUrl({
    url,
    userPrompt,
    userId,
  }: {
    url: string;
    userPrompt: string;
    userId: string;
  }): Promise<
    {
      sourceType: SourceType | null;
      finalUrl: string;
      namespace?: any;
    }[]
  > {
    const result = await this.rssHubService.validateUrl(url);
    if (result.sourceType !== SourceType.RSSHUB) {
      return [result];
    }

    const urls = await this.generateRsshubUrl(url, userPrompt, userId, result.namespace);
    return urls.map((url) => ({ ...result, finalUrl: url }));
  }

  private async generateRsshubUrl(
    userUrl: string,
    userPrompt: string,
    userId: string,
    namespace: any,
  ): Promise<string[]> {
    const namespaceDescription = this.getNamespaceDescription(namespace);
    const response = await this.generateResponse({
      prompt: `User's prompt: ${userPrompt}\nUser's URL: ${userUrl}\nRSS hub namespace description: ${namespaceDescription}`,
      messages: [],
      systemPrompt: systemPrompts.generateRsshubUrl,
      model: EModelNames.gpt_4o_mini,
      userId,
      format: { type: 'json_object' },
      temperature: 0.1,
      alwaysPremium: true,
      requestType: EAiRequestType.rsshub_sources,
    });

    const urls = this.getRssHubUrlsFromResponse(response);

    const workingUrls: string[] = [];
    const notWorkingUrls: string[] = [];

    await async.eachLimit(urls, 10, async (url) => {
      const isWorking = await isRssFeedWorking(url);
      if (isWorking) {
        workingUrls.push(url);
      } else {
        notWorkingUrls.push(url);
      }
    });

    if (workingUrls.length === 0 && notWorkingUrls.length > 0) {
      await this.content.createBrokenSource(userUrl);
    }

    return workingUrls;
  }

  private getRssHubUrlsFromResponse(response: any): string[] {
    const urls: string[] = [];

    if (response?.length) {
      for (const r of response) {
        urls.push(`${this.rssHubService.baseUrl}${r.url}`);
      }
    }

    if (response.url) {
      if (response.url.split(',').length > 1) {
        for (const r of response.url.split(',')) {
          urls.push(`${this.rssHubService.baseUrl}${r}`);
        }
      } else {
        urls.push(`${this.rssHubService.baseUrl}${response.url}`);
      }
    }

    return urls;
  }

  private getNamespaceDescription(namespace: any): string {
    const extraDescription = {
      github:
        ':language is programming language like: javascript, typescript, python. By default use: "any" if not specific programming language is requested',
      telegram: 'do not use searchQuery parameter, just return /telegram/channel/channel_name',
    };
    const shortedNamesSpace = {};

    const extraDescriptionText = extraDescription[namespace.namespaceKey] || '';

    for (const key in namespace.routes) {
      const route = namespace.routes[key];
      shortedNamesSpace[key] = {
        example: route.example,
        parameters: route.parameters,
        extraDescriptionText,
      };
    }

    return JSON.stringify(shortedNamesSpace);
  }
}
