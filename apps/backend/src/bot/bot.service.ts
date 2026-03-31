import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIService } from '@src/ai/ai.service';
import { ContentService } from '@src/content/content.service';
import { EJobNames, EQueueNames } from '@src/jobs/types';
import { RedisService } from '@src/redis/redis.service';
import { getUIByLang } from '@src/texts/ui';
import { UsersService } from '@src/users/users.service';
import {
  SourceType,
  SendMode,
  SendSchedule,
  ScheduleDay,
  Plan,
  User,
  Source,
  Article,
} from '@prisma/client';
import { Queue, FlowProducer, FlowChildJob } from 'bullmq';
import { session, Telegraf } from 'telegraf';
import { extractNameFromUrl } from '@src/bot/bot.utils';
import { KeyboardBuilder } from '@src/bot/classes/KeyboardBuilder';
import {
  MainMenuAction,
  TopicAction,
  SettingsAction,
  SourceAction,
  ShortAction,
  SettingsMainAction,
  SubscriptionAction,
  PredefinedTopicAction,
  LanguageAction,
  CallbackData,
} from '@src/bot/bot.types';
import { PaymentsService } from '@src/payments/payments.service';
import { ReferralsService } from '@src/referrals/referrals.service';
import { withRetry } from '@src/common/utils';
import { getPlanLimits } from '@src/common/limits';
import { UsageService } from '@src/usage/usage.service';
import { systemPrompts } from '@src/texts/prompts';
import { EAiRequestType, EModelNames } from '@src/ai/ai.types';
import async from 'async';
import { ECurrencies } from '@src/payments/payments.types';
import * as fs from 'fs';
import * as path from 'path';
import showdown from 'showdown';
import { UI_RU } from '@src/texts/locales/ru';
import { smartChunkData } from '@src/ai/ai.utils';

interface UserState {
  action?: string;
  data?: any;
}

@Injectable()
export class BotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BotService.name);
  private bot: Telegraf<any>;
  private webhookUrl: string;
  private readonly adminChatId: string;

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisService,
    private readonly ai: AIService,
    private readonly users: UsersService,
    private readonly content: ContentService,
    private readonly payments: PaymentsService,
    private readonly referrals: ReferralsService,
    private readonly usage: UsageService,
    @InjectQueue(EQueueNames.TG) private queue: Queue,
    @InjectQueue(EQueueNames.PROCESSING) private processingQueue: Queue,
    @InjectQueue(EQueueNames.GET_SOURCES) private getSourcesQueue: Queue,
    private readonly flowProducer: FlowProducer,
  ) {
    this.adminChatId = this.config.get('ADMIN_CHAT_ID') || '';
  }

  async onModuleInit() {
    const token = this.config.get('TELEGRAM_BOT_TOKEN');
    if (!token) {
      throw new Error('TELEGRAM_BOT_TOKEN not in .env');
    }

    const domain = this.config.get('WEBHOOK_DOMAIN');
    if (!domain) {
      throw new Error('WEBHOOK_DOMAIN not in .env');
    }

    this.webhookUrl = `${domain}/api/webhook`;
    this.bot = new Telegraf(token);
    this.bot.use(session());

    // Rate limiting middleware
    // this.bot.use(async (ctx, next) => {
    //   if (!ctx.from?.id) return next();
    //   const userId = ctx.from.id;
    //   const key = `rate:${userId}`;
    //   const MAX_REQUESTS = 1;
    //   const WINDOW_SIZE = 1;

    //   const current = await this.redis.incr(key);
    //   if (current === 1) {
    //     await this.redis.expire(key, WINDOW_SIZE);
    //   }
    //   if (current > MAX_REQUESTS) {
    //     return;
    //   }
    //   return next();
    // });

    // Commands
    this.bot.start(async (ctx) => {
      const telegramUser = ctx.from;
      if (!telegramUser?.id) return;

      const telegramId = telegramUser.id.toString();

      // Check if user already registered
      const existingUser = await this.users.findByTelegramId(telegramId);

      // Handle referral payload (if any)
      const payload: string | undefined =
        (ctx as any).startPayload || ctx.message?.text?.split(' ')[1];

      if (!existingUser) {
        // If user is new – ask for language selection first
        const kb = new KeyboardBuilder('ru'); // temporary builder for language selection

        await this.send({
          chatId: telegramId,
          response: 'Выберите язык\nChoose language',
          options: {
            reply_markup: kb.languageSelection(),
            parse_mode: 'HTML',
          },
        });

        // Save state awaiting language selection
        await this.redis.setUserState(telegramId, {
          action: 'select_lang',
          data: { payload },
        });

        return;
      }

      // Existing user – proceed as usual
      const user = await this.registerOrGetUser(telegramUser);
      if (!user) return;

      // Handle referral (ctx.startPayload for Telegraf >=4)
      if (payload) {
        await this.referrals.registerReferral(payload, {
          id: user.id,
          telegramId: user.telegramId,
          username: user.username,
          firstName: user.firstName,
          lastName: user.lastName,
          lang: user.lang,
        });
      }

      // Show welcome or main menu
      await this.sendWelcomeOrMainMenu(user);
    });

    this.bot.command('menu', async (ctx) => {
      const user = await this.registerOrGetUser(ctx.from);
      if (!user) return;
      const UI = getUIByLang(user.lang);
      const keyboardBuilder = new KeyboardBuilder(user.lang);

      await this.send({
        chatId: user.telegramId,
        response: UI.MAIN_MENU.TITLE,
        saveHistory: false,
        options: {
          reply_markup: keyboardBuilder.mainMenu(),
        },
      });

      // Clear any pending state when user explicitly calls main menu command
      await this.redis.deleteUserState(user.telegramId);
    });

    this.bot.help(async (ctx) => {
      const user = await this.registerOrGetUser(ctx.from);
      if (!user) return;
      const UI = getUIByLang(user.lang);

      await this.send({
        chatId: user.telegramId,
        response: UI.HELP_MESSAGE,
        saveHistory: false,
        options: {
          parse_mode: 'HTML',
        },
      });
    });

    // Hidden admin command: /costs <Nd>
    this.bot.command('costs', async (ctx) => {
      const fromId = ctx.from?.id?.toString();
      if (fromId !== this.adminChatId) {
        // Ignore if not admin
        return;
      }

      // Parse argument (e.g., 1d, 2d, 7d). Default: 1 day
      const arg = ctx.message?.text?.split(' ')[1] || '1d';
      const match = arg.match(/^(\d+)[dD]?$/);
      const days = match ? parseInt(match[1], 10) : 1;
      const fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      try {
        const totals = await this.usage.getCostsByRequestType(fromDate);

        const emojiHeader = '💰';
        let message = `${emojiHeader} Косты за ${days} дней:`;

        let totalSum = 0;

        if (Object.keys(totals).length === 0) {
          message += '\n\nНет данных.';
        } else {
          for (const [type, cost] of Object.entries(totals)) {
            message += `\n• ${type}: ${cost.toFixed(2)} $`;
            totalSum += cost;
          }

          message += `\n\n🧮 Итого: ${totalSum.toFixed(2)} $`;
        }

        await this.send({
          chatId: this.adminChatId,
          response: message,
          options: {
            parse_mode: 'HTML',
          },
        });
      } catch (error) {
        this.logger.error('Error fetching costs', error);
        await this.send({
          chatId: this.adminChatId,
          response: 'Ошибка при получении данных о костах.',
        });
      }
    });

    // Callback queries (inline buttons)
    this.bot.on('callback_query', async (ctx) => {
      const callbackQuery = ctx.callbackQuery;
      if (!callbackQuery || !('data' in callbackQuery)) return;

      const data = callbackQuery.data;
      if (!data) return;

      // // Сразу отвечаем на callback query для избежания задержек
      // try {
      //   await ctx.answerCbQuery();
      // } catch (error) {
      //   this.logger.error('Error answering callback query immediately:', error);
      // }

      // Handle language selection before user registration
      if (data === LanguageAction.RU || data === LanguageAction.EN) {
        await this.handleLanguageSelection(ctx, data as LanguageAction);
        return;
      }

      const user = await this.registerOrGetUser(ctx.from);
      if (!user) return;

      await this.handleCallbackQuery(ctx, data, user);
    });

    // Text messages
    this.bot.use(async (ctx, next) => {
      const userMessage = ctx.message?.text;
      if (!userMessage || userMessage.startsWith('/')) {
        return next();
      }

      const user = await this.registerOrGetUser(ctx.from);
      if (!user) return next();

      // Check if user is in a specific state
      const userState = await this.redis.getUserState(user.telegramId);
      if (userState) {
        await this.handleUserInput(ctx, userMessage, userState, user);
        return next();
      }

      // Default AI response
      await this.typing(ctx);
      await this.processingQueue.add(
        EJobNames.PROCESS_USER_MESSAGE,
        {
          chatId: user.telegramId,
          userMessage,
        },
        {
          removeOnComplete: true,
          removeOnFail: true,
          jobId: `${user.telegramId}:${Date.now()}`,
        },
      );
      return next();
    });

    // await this.bot.telegram.setWebhook(this.webhookUrl);
    //this.logger.log(`Bot webhook set to: ${this.webhookUrl}`);

    // Set bot commands for UI
    // await this.setBotCommands();
  }

  private async setBotCommands() {
    try {
      await this.bot.telegram.setMyCommands([
        {
          command: 'menu',
          description: 'Main menu',
        },
        {
          command: 'help',
          description: 'Help',
        },
      ]);
      this.logger.log('Bot commands set successfully');
    } catch (error) {
      this.logger.error('Error setting bot commands:', error);
    }
  }

  async onModuleDestroy() {
    try {
      await this.bot.telegram.deleteWebhook();
      this.logger.log('Webhook deleted');
    } catch (error) {
      this.logger.error('Error deleting webhook:', error);
    }
  }

  async handleUpdate(update: any) {
    try {
      await this.bot.handleUpdate(update);
    } catch (error) {
      this.logger.error('Error handling update:', error);
      throw error;
    }
  }

  private async handleCallbackQuery(ctx: any, data: string, user: any) {
    const UI = getUIByLang(user.lang);
    // 0. Predefined topic onboarding
    if (data.startsWith(PredefinedTopicAction.ADD)) {
      const parts = data.split('_');
      const topicId = parts[parts.length - 1];

      // Add user to topic
      await this.content.addUserToTopic(user.id, topicId);

      // Clear any pending user state (e.g., auto_topic_instruction)
      await this.redis.deleteUserState(user.telegramId);

      // Show topic view
      await this.showTopicView(ctx, topicId, user);
      return;
    }

    try {
      switch (data) {
        // Main menu
        case MainMenuAction.MAIN_MENU:
          await this.showMainMenu(ctx, user);
          break;
        case MainMenuAction.TOPICS:
          await this.showTopicsMenu(ctx, user);
          break;
        case MainMenuAction.SETTINGS:
          await this.showSettingsMenu(ctx, user);
          break;

        // Topics menu
        case TopicAction.CREATE_TOPIC:
          await this.startCreateTopicFlow(ctx, user);
          break;

        // Settings main menu selections
        case SettingsMainAction.TOPICS:
          await this.showSettingsTopicsList(ctx, user);
          break;
        case SettingsMainAction.PLAN:
          await this.showPlanInfo(ctx, user);
          break;
        case SettingsMainAction.INVITE:
          await this.showInviteFriend(ctx, user);
          break;
        case SettingsMainAction.LANGUAGE:
          await this.showLanguageSelection(ctx, user);
          break;

        // Subscription actions
        case SubscriptionAction.BUY:
          await this.showSubscriptionDurations(ctx, user);
          break;

        // Topic actions
        default:
          if (
            data.startsWith(TopicAction.VIEW) ||
            data.startsWith(TopicAction.ADD_SOURCE) ||
            data.startsWith(TopicAction.DELETE)
          ) {
            await this.handleTopicAction(ctx, data, user);
          } else if (
            data.startsWith(ShortAction.SOURCE_PICK) ||
            data.startsWith(SourceAction.AUTO_PICK) ||
            data.startsWith(SourceAction.SELECT_TOPIC) ||
            data.startsWith(ShortAction.SOURCE_REMOVE) ||
            data.startsWith(ShortAction.SOURCE_CONFIRM)
          ) {
            await this.handleSourceAction(ctx, data, user);
          } else if (
            data.startsWith(SettingsAction.TOPIC) ||
            data.startsWith(SettingsAction.MODE_SCHEDULE) ||
            data.startsWith(SettingsAction.MODE_REALTIME) ||
            data.startsWith(SettingsAction.MODE_DEMAND) ||
            data.startsWith(SettingsAction.SCHEDULE_DAILY) ||
            data.startsWith(SettingsAction.SCHEDULE_WEEKLY) ||
            data.startsWith(SettingsAction.DAY_MONDAY) ||
            data.startsWith(SettingsAction.DAY_TUESDAY) ||
            data.startsWith(SettingsAction.DAY_WEDNESDAY) ||
            data.startsWith(SettingsAction.DAY_THURSDAY) ||
            data.startsWith(SettingsAction.DAY_FRIDAY) ||
            data.startsWith(SettingsAction.DAY_SATURDAY) ||
            data.startsWith(SettingsAction.DAY_SUNDAY)
          ) {
            await this.handleSettingsAction(ctx, data, user);
          } else if (data.startsWith(ShortAction.TOPIC_DELETE)) {
            const [, topicId] = data.split('_');
            await this.deleteTopic(ctx, topicId, user);
          } else if (data.startsWith(ShortAction.TOPIC_MANAGE)) {
            const [, topicId] = data.split('_');
            await this.showManageSourcesMenu(ctx, topicId, user);
          } else if (data.startsWith(ShortAction.TOPIC_EDIT_INSTRUCTION)) {
            const [, topicId] = data.split('_');
            await this.startEditInstructionFlow(ctx, topicId, user);
          } else if (data.startsWith(ShortAction.TOPIC_SEND)) {
            const [, topicId] = data.split('_');
            await this.sendTopicDigest(ctx, topicId, user);
          } else if (data.startsWith(ShortAction.TOPIC_POWER_SEARCH)) {
            const [, topicId] = data.split('_');
            await this.toggleTopicPowerSearch(ctx, topicId, user);
          } else if (data.startsWith(SubscriptionAction.DURATION)) {
            const [, monthsStr] = data.split(`${SubscriptionAction.DURATION}_`);
            const months = parseInt(monthsStr, 10);
            await this.showSubscriptionCurrencies(ctx, months, user);
          } else if (data.startsWith(SubscriptionAction.CURRENCY)) {
            const [, , monthsStr, currency] = data.split('_');
            const months = parseInt(monthsStr, 10);
            await this.createPaymentAndShowDetails(ctx, user, months, currency as ECurrencies);
          } else {
            // Неизвестный callback - просто отвечаем
            this.logger.warn(`Unknown callback data: ${data}`);
          }
          break;
      }
    } catch (error) {
      this.logger.error('Error handling callback query:', error);
      // Отправляем сообщение об ошибке

      try {
        await this.send({
          chatId: user.telegramId,
          response: UI.COMMON.ERROR,
          saveHistory: false,
        });
      } catch (replyError) {
        this.logger.error('Error sending error message:', replyError);
      }
    }
  }

  private async handleUserInput(ctx: any, message: string, userState: UserState, user: any) {
    const { action, data } = userState;

    try {
      switch (action) {
        case 'create_topic_name':
          await this.handleCreateTopicName(ctx, message, user);
          break;
        case 'create_topic_instruction':
          await this.handleCreateTopicInstruction(ctx, message, user);
          break;
        case 'edit_instruction':
          await this.handleEditInstruction(ctx, message, data, user);
          break;
        case 'add_source_url':
          await this.handleAddSourceInput(ctx, message, data, user);
          break;
        case 'schedule_time_input':
          await this.handleScheduleTimeInput(ctx, message, data, user);
          break;
        case 'timezone_input':
          await this.handleTimezoneInput(ctx, message, data, user);
          break;
        case 'auto_topic_instruction':
          await this.handleAutoTopicInstruction(ctx, message, user);
          break;
        default:
          await this.redis.deleteUserState(user.telegramId);
          break;
      }
    } catch (error) {
      console.log(error, 'error');
      this.logger.error(`Error handling user input. ${JSON.stringify(userState)}`, error);
      const UI = getUIByLang(user.lang);
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      await this.redis.deleteUserState(user.telegramId);
    }
  }

  private async showMainMenu(ctx: any, user: any) {
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    await this.safeEditMessage({
      ctx,
      text: UI.MAIN_MENU.TITLE,
      options: {
        reply_markup: keyboardBuilder.mainMenu(),
      },
    });
    // Clear any previously stored state so that further text messages are not mis-routed
    await this.redis.deleteUserState(user.telegramId);
  }

  // Topics menu methods
  private async showTopicsMenu(ctx: any, user: any) {
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    const topics = await this.content.getUserTopics(user.id);

    if (topics.length === 0) {
      await this.safeEditMessage({
        ctx,
        text: UI.TOPICS_MENU.EMPTY,
        options: {
          reply_markup: keyboardBuilder.emptyTopics(),
        },
      });
      return;
    }

    await this.safeEditMessage({
      ctx,
      text: UI.TOPICS_MENU.TITLE,
      options: {
        reply_markup: keyboardBuilder.topicsList(topics),
      },
    });
  }

  private async startCreateTopicFlow(ctx: any, user: any) {
    // Check plan limits BEFORE asking for topic name
    const limits = getPlanLimits(user.plan);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    const activeTopics = await this.content.countTopics(user.id);
    if (activeTopics >= limits.topics) {
      await this.safeEditMessage({
        ctx,
        text: UI.LIMITS.TOPICS_LIMIT_REACHED(limits.topics),
        options: {
          reply_markup: keyboardBuilder.topicsList(await this.content.getUserTopics(user.id)),
        },
      });
      return;
    }

    await this.redis.setUserState(user.telegramId, {
      action: 'create_topic_name',
    });
    await this.safeEditMessage({
      ctx,
      text: UI.CREATE_TOPIC.ENTER_NAME,
    });
  }

  private async handleCreateTopicName(ctx: any, name: string, user: any) {
    await this.redis.setUserState(user.telegramId, {
      action: 'create_topic_instruction',
      data: { name },
    });
    const UI = getUIByLang(user.lang);
    await this.send({
      chatId: user.telegramId,
      response: UI.CREATE_TOPIC.ENTER_INSTRUCTION,
      saveHistory: false,
    });
  }

  private async handleCreateTopicInstruction(ctx: any, instruction: string, user: any) {
    const userState = await this.redis.getUserState(user.telegramId);
    const { name } = userState!.data;

    // Use new topic creation flow without automatic sources
    await this.createTopic(ctx, user, name, instruction);
  }

  private async createTopic(
    ctx: any,
    user: any,
    providedTitle: string | null,
    instruction: string,
  ) {
    // Show typing indicator
    await this.typing(ctx);
    const UI = getUIByLang(user.lang);

    try {
      const message = await withRetry({
        operation: () =>
          this.bot.telegram.sendMessage(user.telegramId, UI.PROCESSING_TOPIC.FIRST, {
            parse_mode: 'Markdown',
          }),
      });

      const topics = await this.content.getTopicsTitlesByUserId(user.id);
      // 1. Get topic title using AI (sources will be added later by user)
      const generatedTitle = await this.ai.getTopicName(instruction, topics, user.id);

      const finalTitle = providedTitle ?? generatedTitle;

      // 2. Create topic
      const topic = await this.content.createTopic({
        title: finalTitle,
        prompt: instruction,
        userId: user.id,
        recommendedSources: [],
      });

      await this.generateSources({
        user,
        topicId: topic.id,
        ctx,
        messageId: message.message_id,
      });
    } catch (error) {
      this.logger.error('Error creating topic automatically:', error);
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      await this.redis.deleteUserState(user.telegramId);
    }
  }

  private getUrlsFromResponse(response: string) {
    const urlRegex = /https?:\/\/[^\s/$.?#].[^\s"]*/gi;
    const matches = response.match(urlRegex);
    return matches ? matches : [];
  }

  public async generateSources({
    user,
    topicId,
    ctx,
    messageId,
  }: {
    user: User;
    topicId: string;
    ctx?: any;
    messageId?: number;
  }) {
    const UI = getUIByLang(user.lang);
    const topic = await this.content.getUserTopic(user.id, topicId);
    if (!topic) {
      return;
    }

    await this.safeEditMessage({
      ctx,
      text: UI.PROCESSING_TOPIC.FIRST_2,
      messageId,
      options: {
        parse_mode: 'Markdown',
      },
    });

    const topSources = await this.content.getTopSources(50);
    const input = `User's instruction: ${topic.prompt}\n\nSources: ${topSources
      .map((s) =>
        JSON.stringify({
          id: s.id,
          url: s.url,
          description: s.description,
        }),
      )
      .join(', ')}`;
    const firstResponse = await this.ai.generateResponse({
      systemPrompt: systemPrompts.getFirstSources,
      prompt: input,
      messages: [],
      model: EModelNames.gpt_4o_mini,
      userId: user.id,
      format: { type: 'json_object' },
      alwaysPremium: true,
      requestType: EAiRequestType.first_sources,
      temperature: 0.1,
    });

    let chosenIds = Array.isArray(firstResponse.sources) ? firstResponse.sources : [];
    if (Array.isArray(firstResponse) && firstResponse.length > 0) {
      chosenIds = firstResponse;
    }

    const sourceIds: string[] = chosenIds;

    if (chosenIds.length < 5) {
      await this.safeEditMessage({
        ctx,
        text: UI.PROCESSING_TOPIC.SECOND,
        messageId,
        options: {
          parse_mode: 'Markdown',
        },
      });
      // if we have less than 5 sources, we need to generate more
      const response = await this.ai.generateResponse({
        systemPrompt: systemPrompts.getSources,
        prompt: topic.prompt,
        messages: [],
        model: EModelNames.gpt_4o_mini,
        userId: user.id,
        format: { type: 'json_object' },
        alwaysPremium: true,
        requestType: EAiRequestType.sources,
        temperature: 0.1,
      });

      if (!response) {
        if (ctx) {
          await this.redis.deleteUserState(user.telegramId);
          await this.safeEditMessage({
            ctx,
            text: UI.CREATE_TOPIC.SUCCESS(topic.title),
            messageId,
          });
          await this.startAddSourceUrlFlow(ctx, topic.id, user);
        }
        return;
      }

      let unfilteredSources = Array.isArray(response.sources) ? response.sources : [];
      if (Array.isArray(response) && response.length > 0) {
        unfilteredSources = response;
      }

      let index = 0;

      if (unfilteredSources) {
        await async.eachLimit(unfilteredSources, 10, async (source) => {
          const { url, description } = source;
          const brokenUrl = await this.content.getBrokenSource(url);
          if (brokenUrl) {
            return;
          }

          const urls = await this.ai.validateUrl({
            url,
            userPrompt: topic.prompt,
            userId: user.id,
          });

          for (const url of urls) {
            if (url.sourceType) {
              let source = await this.content.getSourceByUrl(url.finalUrl);
              if (!source) {
                source = await this.content.createSource({
                  url: url.finalUrl,
                  type: url.sourceType,
                  name: extractNameFromUrl(url.finalUrl, url.sourceType),
                  description: description || '',
                });
              }

              if (source) {
                sourceIds.push(source.id);
              }
            }
          }

          index++;

          await this.safeEditMessage({
            ctx,
            text: UI.PROCESSING_TOPIC.THIRD(index + 1, unfilteredSources.length),
            messageId,
            options: {
              parse_mode: 'Markdown',
            },
          });
        });
      }
    }

    await this.content.updateTopic(topic.id, {
      recommendedSources: Array.from(new Set(sourceIds)),
    });

    await this.redis.deleteUserState(user.telegramId);
    await this.safeEditMessage({
      ctx,
      text: UI.CREATE_TOPIC.SUCCESS(topic.title),
      messageId,
    });

    if (ctx) {
      await this.startAddSourceUrlFlow(ctx, topic.id, user);
    }
  }

  private async safeEditMessage({
    ctx,
    text,
    options,
    messageId,
    chatId,
  }: {
    ctx?: any;
    text: string;
    options?: any;
    messageId?: number;
    chatId?: string;
  }) {
    const telegramId = chatId || ctx?.chat?.id;

    if (!telegramId) {
      return;
    }

    if (messageId) {
      await withRetry({
        operation: () =>
          this.bot.telegram.editMessageText(telegramId, messageId, undefined, text, options),
      });
      return;
    }

    if (!ctx) {
      return;
    }
    try {
      await withRetry({
        operation: () => ctx.editMessageText(text, options),
      });
    } catch (error: any) {
      this.logger.warn('Failed to edit message, sending new one:', error?.message || error);
      try {
        await withRetry({
          operation: () => ctx.reply(text, options),
        });
      } catch (replyError: any) {
        this.logger.error('Failed to send new message:', replyError);
        throw replyError;
      }
    }
  }

  // Topic view and management
  private async handleTopicAction(ctx: any, data: string, user: any) {
    const [action, ...params] = data.split('_');
    const topicId = params[params.length - 1];

    switch (params[0]) {
      case 'view':
        await this.showTopicView(ctx, topicId, user);
        break;
      case 'edit':
        if (params[1] === 'instruction') {
          await this.startEditInstructionFlow(ctx, topicId, user);
        }
        break;
      case 'add':
        if (params[1] === 'source') {
          await this.startAddSourceUrlFlow(ctx, topicId, user);
        }
        break;
      case 'manage':
        if (params[1] === 'sources') {
          await this.showManageSourcesMenu(ctx, topicId, user);
        }
        break;
      case 'delete':
        if (params[1] === 'confirm') {
          await this.deleteTopic(ctx, topicId, user);
        } else {
          await this.showDeleteTopicConfirmation(ctx, topicId, user);
        }
        break;
    }
  }

  private async showTopicView(ctx: any, topicId: string, user: any) {
    const topic = await this.content.getUserTopic(user.id, topicId);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      return;
    }

    const sources = await this.content.getTopicSources(topicId);
    const sourcesCount = sources.length;

    const message = [
      UI.TOPIC_VIEW.TITLE(`${topic.title} ${topic.disabled ? '🔒' : ''}`),
      UI.TOPIC_VIEW.INSTRUCTION(topic.prompt),
      UI.TOPIC_VIEW.SOURCES_COUNT(sourcesCount),
    ].join('\n\n');

    await this.safeEditMessage({
      ctx,
      text: message,
      options: {
        reply_markup: keyboardBuilder.topicView(topicId, topic.powerSearch),
      },
    });
  }

  private async toggleTopicPowerSearch(ctx: any, topicId: string, user: any) {
    try {
      const newPowerSearch = await this.content.toggleUserTopicPowerSearch(user.id, topicId);

      // Show updated topic view
      await this.showTopicView(ctx, topicId, user);
    } catch (error) {
      const UI = getUIByLang(user.lang);
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
    }
  }

  private async handleSourceAction(ctx: any, data: string, user: any) {
    // 1.5. Pick recommended source
    if (data.startsWith(ShortAction.SOURCE_PICK)) {
      const [, sourceId, topicId] = data.split('_');
      await this.addRecommendedSource(ctx, sourceId, topicId, user);
      return;
    }

    // 2. New shortened callback data for remove/confirm actions
    if (data.startsWith(ShortAction.SOURCE_REMOVE)) {
      const [, sourceId, topicId] = data.split('_');
      await this.showRemoveSourceConfirmation(ctx, sourceId, topicId, user);
      return;
    }

    if (data.startsWith(ShortAction.SOURCE_CONFIRM)) {
      const [, sourceId, topicId] = data.split('_');
      await this.removeSourceFromTopic(ctx, sourceId, topicId, user);
      return;
    }

    // 3. Handle old format (action_param1_param2...)
    const [action, ...params] = data.split('_');

    switch (params[0]) {
      case 'select':
        if (params[1] === 'topic') {
          const topicId = params[2];
          await this.startAddSourceUrlFlow(ctx, topicId, user);
        }
        break;
      case 'remove':
        if (params[1] === 'confirm') {
          const sourceId = params[2];
          const topicId = params[3];
          await this.removeSourceFromTopic(ctx, sourceId, topicId, user);
        } else {
          const sourceId = params[1];
          const topicId = params[2];
          await this.showRemoveSourceConfirmation(ctx, sourceId, topicId, user);
        }
        break;
    }
  }

  private async startAddSourceUrlFlow(ctx: any, topicId: string, user: any) {
    // Check plan limits BEFORE asking for URL
    const limits = getPlanLimits(user.plan);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    const currentSources = await this.content.countUserSources(user.id);
    if (currentSources >= limits.sources) {
      const topic = await this.content.getUserTopic(user.id, topicId);
      await this.safeEditMessage({
        ctx,
        text: UI.LIMITS.SOURCES_LIMIT_REACHED(limits.sources),
        options: {
          reply_markup: keyboardBuilder.topicView(topicId, topic?.powerSearch ?? true),
        },
      });
      return;
    }

    // Fetch recommended sources for this topic
    let replyMarkup: any | undefined;
    let message = UI.ADD_SOURCE.ENTER_URL;

    try {
      const topic = await this.content.getUserTopic(user.id, topicId);
      const recommendedIds: string[] =
        topic?.recommendedSources?.filter(
          (id) => !topic.sources.find((source) => source.sourceId === id),
        ) || [];

      if (recommendedIds.length) {
        const sourcesRaw = await Promise.all(
          recommendedIds.map((id) => this.content.getSourceById(id)),
        );
        const sources = sourcesRaw.filter(Boolean) as Array<{
          id: string;
          name?: string;
          url: string;
        }>;

        if (sources.length) {
          message += `\n\n${UI.ADD_SOURCE.RECOMMENDATION_HINT}`;
          replyMarkup = keyboardBuilder.recommendedSources(sources, topicId);
        }
      }
    } catch (err) {
      this.logger.error('Error building recommended sources keyboard', err);
    }

    await this.redis.setUserState(user.telegramId, {
      action: 'add_source_url',
      data: { topicId },
    });

    if (replyMarkup) {
      await this.safeEditMessage({
        ctx,
        text: message,
        options: { reply_markup: replyMarkup },
      });
    } else {
      await this.safeEditMessage({
        ctx,
        text: message,
      });
    }
  }

  private async handleAddSourceInput(ctx: any, input: string, data: any, user: any) {
    const { topicId } = data;
    const UI = getUIByLang(user.lang);
    // Показываем сообщение о определении типа
    const [, urls, topic] = await Promise.all([
      this.send({
        chatId: user.telegramId,
        response: UI.ADD_SOURCE.DETECTING,
        saveHistory: false,
      }),
      this.ai.getUrlsFromText(input),
      this.content.getUserTopic(user.id, topicId),
    ]);

    const filteredUrls: { sourceType: SourceType | null; finalUrl: string; namespace?: any }[] = [];

    await async.eachLimit(urls, 10, async (url) => {
      const validatedUrl = await this.ai.validateUrl({
        url,
        userPrompt: topic?.prompt || '',
        userId: user.id,
      });

      for (const u of validatedUrl) {
        if (u.sourceType) {
          filteredUrls.push(u);
        }
      }
    });

    if (filteredUrls.length === 0) {
      await this.send({
        chatId: user.telegramId,
        response: UI.ADD_SOURCE.RSS_NOT_FOUND,
        saveHistory: false,
      });
      // Clear user state so the user is not stuck in the add_source_url flow
      await this.redis.deleteUserState(user.telegramId);
      return;
    }

    for (const url of filteredUrls) {
      const { sourceType, finalUrl } = url;

      if (!sourceType) {
        continue;
      }

      await this.createSource(ctx, topicId, encodeURIComponent(finalUrl), sourceType, user);
    }

    const keyboardBuilder = new KeyboardBuilder(user.lang);

    if (topic?.sources.length === 0) {
      await this.safeEditMessage({
        ctx,
        text:
          UI.ADD_SOURCE.SUCCESS(filteredUrls.length) +
          '\n\n' +
          UI.TOPIC_SETTINGS.SCHEDULE(topic?.title || ''),
        options: {
          reply_markup: keyboardBuilder.topicSettingsModes(topicId),
        },
      });
    } else {
      await this.safeEditMessage({
        ctx,
        text: UI.ADD_SOURCE.SUCCESS(filteredUrls.length),
        options: {
          reply_markup: keyboardBuilder.mainMenu(),
        },
      });
    }

    await this.redis.deleteUserState(user.telegramId);
  }

  private async createSource(
    ctx: any,
    topicId: string,
    encodedUrl: string,
    type: SourceType,
    user: any,
  ) {
    const url = decodeURIComponent(encodedUrl);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);

    // Fork if not owner before linking
    const isOwner = await this.content.isTopicOwner(user.id, topicId);
    if (!isOwner) {
      const fork = await this.content.forkTopicForUser(user.id, topicId);
      topicId = fork.id;
    }

    try {
      // Check if source already exists
      const [existingSource, userTopic] = await Promise.all([
        this.content.getSourceByUrl(url),
        this.content.getUserTopic(user.id, topicId),
      ]);
      let source;

      if (existingSource) {
        source = existingSource;
      } else {
        source = await this.content.createSource({
          url,
          type,
          name: extractNameFromUrl(url, type),
        });
      }

      const existingLink = await this.content.getTopicSourceLink(topicId, source.id);
      if (existingLink) {
        return;
      }

      // Link topic to source
      await this.content.linkTopicToSource(topicId, source.id);

      // Check if this is the first topic and send settings
      if (userTopic?.sources.length === 0) {
        const messageId = ctx.update?.callback_query?.message?.message_id;
        await this.addSendDigestJob({
          topicId,
          user,
          force: true,
          messageId,
          children:
            source.type !== SourceType.REDDIT
              ? [
                  {
                    name: EJobNames.PARSE_SOURCE,
                    queueName: EQueueNames.PARSING,
                    data: { url: source.url, topicId, userId: user.id },
                    opts: {
                      removeOnComplete: true,
                      removeOnFail: true,
                      jobId: source.id,
                    },
                  },
                ]
              : [],
        });
      }
    } catch (error) {
      this.logger.error('Error creating source:', error);
      await this.safeEditMessage({
        ctx,
        text: UI.ADD_SOURCE.ERROR,
        options: {
          reply_markup: keyboardBuilder.mainMenu(),
        },
      });
    }
  }

  // Settings menu
  private async showSettingsMenu(ctx: any, user: any) {
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    await this.safeEditMessage({
      ctx,
      text: UI.SETTINGS_HOME.TITLE,
      options: {
        reply_markup: keyboardBuilder.settingsMain(),
      },
    });
  }

  // Show list of topics inside settings
  private async showSettingsTopicsList(ctx: any, user: any) {
    const topics = await this.content.getTopicsByUserId(user.id);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    if (topics.length === 0) {
      await this.safeEditMessage({
        ctx,
        text: UI.SETTINGS_MENU.EMPTY,
        options: {
          reply_markup: keyboardBuilder.backToSettings(),
        },
      });
      return;
    }

    await this.safeEditMessage({
      ctx,
      text: UI.SETTINGS_MENU.DESCRIPTION,
      options: {
        reply_markup: keyboardBuilder.settingsTopics(topics),
      },
    });
  }

  // Show plan/subscription info
  private async showPlanInfo(ctx: any, user: any) {
    const now = new Date();
    const hasPremium = user.planEndsAt && user.planEndsAt > now;
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    let message: string;

    if (hasPremium) {
      const endDate = user.planEndsAt!.toISOString().split('T')[0];
      const daysLeft = Math.ceil(
        (user.planEndsAt!.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
      // Re-use existing localized message for active premium
      message = UI.SUBSCRIPTION.ACTIVATED(endDate, daysLeft);
    } else {
      message = UI.SETTINGS_HOME.PLAN_INFO;
    }

    await this.safeEditMessage({
      ctx,
      text: message,
      options: {
        parse_mode: 'Markdown',
        reply_markup: keyboardBuilder.planInfo(hasPremium),
      },
    });
  }

  // Show invite friend info
  private async showInviteFriend(ctx: any, user: any) {
    const baseLink = this.config.get('BOT_BASE_LINK') || 'https://t.me/branfi_bot';
    const referralLink = `${baseLink}?start=${user.telegramId}`;
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    const message = UI.SETTINGS_HOME.INVITE_INFO(referralLink);

    await this.safeEditMessage({
      ctx,
      text: message,
      options: {
        reply_markup: keyboardBuilder.backToSettings(),
      },
    });
  }

  // Show language selection in settings
  private async showLanguageSelection(ctx: any, user: any) {
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    await this.safeEditMessage({
      ctx,
      text: UI.SETTINGS_HOME.LANGUAGE_INFO,
      options: {
        reply_markup: keyboardBuilder.languageSelectionSettings(),
      },
    });
  }

  private async handleSettingsAction(ctx: any, data: string, user: any) {
    const [action, ...params] = data.split('_');

    switch (params[0]) {
      case 'topic':
        const topicId = params[1];
        await this.showTopicSettings(ctx, topicId, user);
        break;
      case 'mode':
        const mode = params[1];
        const topicIdForMode = params[2];
        await this.handleNotificationModeChange(ctx, mode, topicIdForMode, user);
        break;
      case 'schedule':
        if (params[1] === 'daily' || params[1] === 'weekly') {
          const frequency = params[1];
          const topicIdForSchedule = params[2];
          await this.handleScheduleFrequencySelection(ctx, frequency, topicIdForSchedule, user);
        }
        break;
      case 'day':
        const day = params[1].toLowerCase() as keyof typeof ScheduleDay;
        const topicIdForDay = params[2];
        await this.handleScheduleDaySelection(ctx, day, topicIdForDay, user);
        break;
    }
  }

  private async showTopicSettings(ctx: any, topicId: string, user: any) {
    const topic = await this.content.getUserTopic(user.id, topicId);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      return;
    }

    await this.safeEditMessage({
      ctx,
      text: UI.TOPIC_SETTINGS.SCHEDULE(topic.title),
      options: {
        reply_markup: keyboardBuilder.topicSettingsModes(topicId),
      },
    });
  }

  private async handleNotificationModeChange(ctx: any, mode: string, topicId: string, user: any) {
    const topic = await this.content.getUserTopic(user.id, topicId);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      return;
    }

    let message = '';
    let keyboard;

    try {
      switch (mode) {
        case 'schedule':
          if (!user.timezoneOffset) {
            // Ask for timezone first
            message = UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.TIMEZONE_INPUT;
            keyboard = {
              inline_keyboard: [
                [
                  {
                    text: UI.TOPIC_SETTINGS.BUTTONS.BACK,
                    callback_data: CallbackData.settingsTopic(topicId),
                  },
                ],
              ],
            };

            // Set user state to expect timezone input
            await this.redis.setUserState(user.telegramId, {
              action: 'timezone_input',
              data: { topicId },
            });
          } else {
            // Timezone is already set, proceed with schedule settings
            message =
              UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.TITLE +
              '\n\n' +
              UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.FREQUENCY;
            keyboard = keyboardBuilder.scheduleFrequencies(topicId);
          }
          break;
        case 'realtime':
          // Update topic to ASAP mode
          await this.content.updateTopicUser(user.id, topicId, {
            mode: SendMode.ASAP,
            schedule: null,
            scheduleDay: null,
            scheduleTime: null,
          });
          message = `${UI.TOPIC_SETTINGS.ACTIVATED(UI.TOPIC_SETTINGS.MODES.REALTIME, topic.title)}\n\n${UI.TOPIC_SETTINGS.SUCCESS}`;
          keyboard = keyboardBuilder.realtimeMode();
          break;
        case 'demand':
          // Update topic to DEMAND mode
          await this.content.updateTopicUser(user.id, topicId, {
            mode: SendMode.DEMAND,
            schedule: null,
            scheduleDay: null,
            scheduleTime: null,
          });
          message = `${UI.TOPIC_SETTINGS.ACTIVATED(UI.TOPIC_SETTINGS.MODES.ON_DEMAND, topic.title)}\n\n${UI.TOPIC_SETTINGS.SUCCESS}`;
          keyboard = keyboardBuilder.demandMode();
          break;
        default:
          await this.send({
            chatId: user.telegramId,
            response: UI.COMMON.ERROR,
            saveHistory: false,
          });
          return;
      }

      await this.safeEditMessage({
        ctx,
        text: message,
        options: {
          reply_markup: keyboard,
        },
      });
    } catch (error) {
      this.logger.error('Error updating topic mode:', error);
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
    }
  }

  private async handleScheduleFrequencySelection(
    ctx: any,
    frequency: 'daily' | 'weekly',
    topicId: string,
    user: any,
  ) {
    const topic = await this.content.getUserTopic(user.id, topicId);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      return;
    }

    try {
      if (frequency === 'daily') {
        // For daily schedule, update topic and ask for time input
        await this.content.updateTopicUser(user.id, topicId, {
          mode: SendMode.SCHEDULE,
          schedule: SendSchedule.DAILY,
          scheduleDay: null,
        });

        // Set user state to expect time input
        await this.redis.setUserState(user.telegramId, {
          action: 'schedule_time_input',
          data: { topicId, frequency: 'daily' },
        });

        await this.safeEditMessage({
          ctx,
          text: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.TIME_INPUT,
        });
      } else if (frequency === 'weekly') {
        // For weekly schedule, ask for day selection first
        await this.safeEditMessage({
          ctx,
          text: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAY,
          options: {
            reply_markup: keyboardBuilder.scheduleDayOptions(topicId),
          },
        });
      }
    } catch (error) {
      this.logger.error('Error updating schedule frequency:', error);
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
    }
  }

  private async handleScheduleDaySelection(
    ctx: any,
    day: keyof typeof ScheduleDay,
    topicId: string,
    user: any,
  ) {
    const topic = await this.content.getUserTopic(user.id, topicId);
    const UI = getUIByLang(user.lang);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      return;
    }

    try {
      // Map day string to ScheduleDay enum
      const dayMap: Record<string, ScheduleDay> = {
        monday: ScheduleDay.MONDAY,
        tuesday: ScheduleDay.TUESDAY,
        wednesday: ScheduleDay.WEDNESDAY,
        thursday: ScheduleDay.THURSDAY,
        friday: ScheduleDay.FRIDAY,
        saturday: ScheduleDay.SATURDAY,
        sunday: ScheduleDay.SUNDAY,
      };

      const scheduleDay = dayMap[day.toString().toLowerCase()];
      if (!scheduleDay) {
        await this.send({
          chatId: user.telegramId,
          response: UI.COMMON.ERROR,
          saveHistory: false,
        });
        return;
      }

      // Update topic with weekly schedule and selected day
      await this.content.updateTopicUser(user.id, topicId, {
        mode: SendMode.SCHEDULE,
        schedule: SendSchedule.WEEKLY,
        scheduleDay: scheduleDay,
      });

      // Set user state to expect time input
      await this.redis.setUserState(user.telegramId, {
        action: 'schedule_time_input',
        data: { topicId, frequency: 'weekly' },
      });

      // Ask for time input
      await this.safeEditMessage({
        ctx,
        text: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.TIME_INPUT,
      });
    } catch (error) {
      this.logger.error('Error updating schedule day:', error);
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
    }
  }

  private async handleScheduleTimeInput(ctx: any, timeInput: string, data: any, user: any) {
    const { topicId, frequency } = data;
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);

    // Validate time format (HH:MM)
    const timeRegex = /^([01]?[0-9]|2[0-3]):([0-5][0-9])$/;
    if (!timeRegex.test(timeInput)) {
      await this.send({
        chatId: user.telegramId,
        response: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.INVALID_TIME,
        saveHistory: false,
      });
      return;
    }

    const topic = await this.content.getUserTopic(user.id, topicId);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      await this.redis.deleteUserState(user.telegramId);
      return;
    }

    try {
      // Update topic with entered time
      await this.content.updateTopicUser(user.id, topicId, {
        scheduleTime: timeInput,
      });

      // Get updated topic to have latest schedule info
      const updatedTopic = await this.content.getUserTopic(user.id, topicId);
      if (!updatedTopic) {
        await this.send({
          chatId: user.telegramId,
          response: UI.COMMON.ERROR,
          saveHistory: false,
        });
        await this.redis.deleteUserState(user.telegramId);
        return;
      }

      const settings = (updatedTopic as any).settings as any;
      const dayText = this.getScheduleDayText(settings.scheduleDay, UI);
      const scheduleText =
        settings.schedule === SendSchedule.DAILY
          ? `${UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAILY_AT} ${timeInput}`
          : `${UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.WEEKLY_ON} ${dayText} ${UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.AT} ${timeInput}`;

      await this.redis.deleteUserState(user.telegramId);
      await this.send({
        chatId: user.telegramId,
        response: `${UI.TOPIC_SETTINGS.ACTIVATED(scheduleText, topic.title)}\n\n${UI.TOPIC_SETTINGS.SUCCESS}`,
        saveHistory: false,
        options: {
          reply_markup: keyboardBuilder.mainMenu(),
        },
      });
    } catch (error) {
      this.logger.error('Error updating schedule time:', error);
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      await this.redis.deleteUserState(user.telegramId);
    }
  }

  private async handleTimezoneInput(ctx: any, timezoneInput: string, data: any, user: any) {
    const { topicId } = data;
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    // Validate timezone format (+2, -3, +6, etc.)
    const timezoneRegex = /^[+-]\d{1,2}$/;
    if (!timezoneRegex.test(timezoneInput)) {
      await this.send({
        chatId: user.telegramId,
        response: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.INVALID_TIMEZONE,
        saveHistory: false,
      });
      return;
    }

    // Parse timezone offset
    const timezoneOffset = parseInt(timezoneInput);

    // Validate timezone range (-12 to +14)
    if (timezoneOffset < -12 || timezoneOffset > 14) {
      await this.send({
        chatId: user.telegramId,
        response: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.INVALID_TIMEZONE,
        saveHistory: false,
      });
      return;
    }

    try {
      // Update user's timezone
      await this.users.update(user.id, {
        timezoneOffset: timezoneOffset,
      });

      // Clear user state
      await this.redis.deleteUserState(user.telegramId);

      // Show success message and proceed to schedule settings
      const message =
        UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.TIMEZONE_SAVED +
        '\n\n' +
        UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.TITLE +
        '\n\n' +
        UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.FREQUENCY;

      await this.send({
        chatId: user.telegramId,
        response: message,
        saveHistory: false,
        options: {
          reply_markup: keyboardBuilder.scheduleFrequencies(topicId),
        },
      });
    } catch (error) {
      this.logger.error('Error updating user timezone:', error);
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      await this.redis.deleteUserState(user.telegramId);
    }
  }

  private getScheduleDayText(
    scheduleDay: ScheduleDay | null | undefined,
    UI: typeof UI_RU,
  ): string {
    if (!scheduleDay) return '';

    const dayMap: Record<ScheduleDay, string> = {
      [ScheduleDay.MONDAY]: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS_SHORT.MONDAY,
      [ScheduleDay.TUESDAY]: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS_SHORT.TUESDAY,
      [ScheduleDay.WEDNESDAY]: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS_SHORT.WEDNESDAY,
      [ScheduleDay.THURSDAY]: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS_SHORT.THURSDAY,
      [ScheduleDay.FRIDAY]: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS_SHORT.FRIDAY,
      [ScheduleDay.SATURDAY]: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS_SHORT.SATURDAY,
      [ScheduleDay.SUNDAY]: UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS_SHORT.SUNDAY,
    };

    return dayMap[scheduleDay] || scheduleDay;
  }

  private async startEditInstructionFlow(ctx: any, topicId: string, user: any) {
    const topic = await this.content.getUserTopic(user.id, topicId);
    const UI = getUIByLang(user.lang);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      return;
    }

    await this.redis.setUserState(user.telegramId, {
      action: 'edit_instruction',
      data: { topicId },
    });

    const message = [
      UI.EDIT_INSTRUCTION.CURRENT(topic.prompt),
      '',
      UI.EDIT_INSTRUCTION.ENTER_NEW,
    ].join('\n');

    await ctx.editMessageText(message, {
      parse_mode: 'Markdown',
    });
  }

  private async handleEditInstruction(ctx: any, instruction: string, data: any, user: any) {
    let { topicId } = data;
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    // If user isn't owner, fork topic first
    const isOwner = await this.content.isTopicOwner(user.id, topicId);
    if (!isOwner) {
      const fork = await this.content.forkTopicForUser(user.id, topicId);
      topicId = fork.id;
    }

    try {
      await Promise.all([
        this.content.updateTopic(topicId, {
          prompt: instruction,
        }),
        this.getSourcesQueue.add(EJobNames.GET_SOURCES, {
          topicId,
          user,
        }),
        this.addSendDigestJob({ topicId, user, force: true, children: [] }),
        this.redis.deleteUserState(user.telegramId),
      ]);

      await this.send({
        chatId: user.telegramId,
        response: UI.EDIT_INSTRUCTION.SUCCESS,
        saveHistory: false,
        options: {
          reply_markup: keyboardBuilder.mainMenu(),
        },
      });
    } catch (error) {
      this.logger.error('Error updating instruction:', error);
      await this.send({
        chatId: user.telegramId,
        response: UI.EDIT_INSTRUCTION.ERROR,
        saveHistory: false,
      });
      await this.redis.deleteUserState(user.telegramId);
    }
  }

  private async addSendDigestJob({
    topicId,
    user,
    force,
    children,
    messageId,
  }: {
    topicId: string;
    user: any;
    force: boolean;
    children?: FlowChildJob[];
    messageId?: number;
  }) {
    await this.flowProducer.add({
      name: EJobNames.SEND_DIGEST,
      queueName: EQueueNames.SEND_DIGEST_QUEUE,
      data: { topicId, user, force, messageId },
      opts: {
        removeOnComplete: true,
        removeOnFail: true,
        jobId: `${topicId}:${user.id}:digest:${Date.now()}`,
      },
      children,
    });
  }

  async sendDigest({
    user,
    topicId,
    force,
    byCron,
    userMessage,
    alwaysPremium,
    messageId,
  }: {
    user: User;
    topicId: string;
    force?: boolean;
    byCron?: boolean;
    userMessage?: string;
    alwaysPremium?: boolean;
    messageId?: number;
  }): Promise<void> {
    const topic = await this.content.getUserTopic(user.id, topicId);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: getUIByLang(user.lang).NEWS.NO_TOPIC,
        saveHistory: false,
      });
      return;
    }

    let newArticles: (Article & { source: string })[] = [];
    const lastSentAt = topic?.settings?.lastResponseAt
      ? new Date(topic.settings.lastResponseAt)
      : new Date(Date.now() - 1000 * 60 * 60 * 24 * 30);

    const UI = getUIByLang(user.lang);

    if (force) {
      // Ignore lastResponseAt and fetch recent articles
      newArticles = await this.content.getTopicArticles(topicId, {
        limit: 100,
      });
    } else {
      newArticles = await this.content.getTopicArticles(topicId, {
        since: lastSentAt,
      });

      // Deduplicate articles that have already been sent to this user for the topic
      const unsentArticles: (Article & { source: string })[] = [];
      for (const article of newArticles) {
        const alreadySent = await this.redis.isArticleSent({
          userId: user.id,
          topicId,
          articleId: article.id,
        });
        if (!alreadySent) {
          unsentArticles.push(article);
        }
      }
      newArticles = unsentArticles;
    }

    const languageCode = await this.ai.getLanguageCode({
      topicPrompt: topic.prompt,
      usersPrompt: userMessage,
      user,
    });

    const articlesHash = this.redis.generateArticlesHash(newArticles.map((a) => a.id));

    if (byCron && newArticles.length > 0 && !topic.powerSearch) {
      const cachedDigest = await this.redis.getDigest(topicId, articlesHash, languageCode);

      if (cachedDigest) {
        await Promise.all([
          this.send({
            chatId: user.telegramId,
            response: cachedDigest,
            saveHistory: true,
          }),
          this.content.updateTopicUser(user.id, topicId, { lastResponseAt: new Date() }),
        ]);
        return;
      }
    }

    const usersPrompt = topic?.prompt || '';
    const prompt =
      usersPrompt + (userMessage ? `\n\nAdditional user instructions: ${userMessage}` : '');

    const isPowerSearch = user.plan === Plan.PREMIUM && topic.powerSearch;

    await this.safeEditMessage({
      messageId,
      chatId: user.telegramId,
      text: UI.PROCESSING.DIGEST_EXTERNAL_STEP(isPowerSearch),
    });

    const [externalData, powerNews] = await Promise.all([
      this.ai.getExternalContent({
        sources: topic.sources.map((s) => s.source),
        prompt,
        user,
        topicId,
        languageCode,
        since: lastSentAt,
      }),
      isPowerSearch
        ? this.ai.getArbitraryNews({
            user,
            prompt: topic.prompt + '\n\n' + userMessage,
            since: lastSentAt,
          })
        : Promise.resolve(undefined),
    ]);

    const { externalContent, articlesScanned } = externalData;

    if (newArticles.length === 0 && !externalContent && !powerNews) {
      if (byCron) {
        return;
      }
      await this.sendNoNewsMessage(user.telegramId, user.lang, articlesScanned);
      return;
    }

    // Smart chunking based on context window constraints
    const userPrompt = `User's language: ${languageCode}\nUser's prompt: "${prompt}"`;
    const chunks = smartChunkData({
      items: newArticles.map((a) => ({
        id: a.id,
        title: a.title,
        url: a.url,
        content: a.content || '',
      })),
      model: EModelNames.gpt_4o_mini,
      systemPrompt: systemPrompts.digest,
      userPrompt,
      outputMargin: 4000,
      jsonOverheadPerItem: 50,
    });

    const articleDigests: string[] = [];

    await this.safeEditMessage({
      messageId,
      chatId: user.telegramId,
      text: UI.PROCESSING.DIGEST_FINAL_STEP,
    });

    await async.eachLimit(chunks, 10, async (chunk) => {
      const chunkDigest = await this.ai.generateResponse({
        prompt: `User's language: ${languageCode}
User's prompt: "${prompt}"
Articles: ${JSON.stringify(chunk)}`,
        messages: [],
        userId: user.id,
        systemPrompt: systemPrompts.digest,
        model: EModelNames.gpt_4o_mini,
        requestType: EAiRequestType.digest,
        format: { type: 'json_object' },
        alwaysPremium,
      });

      // Extract summaries from different possible response shapes while making
      // sure we only add plain strings to the resulting list. This prevents
      // objects being coerced to "[object Object]" later when we join them.

      // Case 1: the whole response is an array of summaries / objects
      if (Array.isArray(chunkDigest)) {
        for (const item of chunkDigest) {
          const summary = typeof item === 'string' ? item : item?.summary;
          if (typeof summary === 'string' && summary.trim()) {
            articleDigests.push(summary.trim());
          }
        }
      }

      // Case 2: the response is an object with a "summaries" array inside
      if (Array.isArray((chunkDigest as any)?.summaries)) {
        for (const item of (chunkDigest as any).summaries) {
          const summary = typeof item === 'string' ? item : item?.summary;
          if (typeof summary === 'string' && summary.trim()) {
            articleDigests.push(summary.trim());
          }
        }
      }

      // Case 3: the response is an object with a single "summary" field
      const singleSummary = (chunkDigest as any)?.summary;
      if (typeof singleSummary === 'string' && singleSummary.trim()) {
        articleDigests.push(singleSummary.trim());
      }
    });

    if (articleDigests.length === 0 && !externalContent && !powerNews) {
      await this.sendNoNewsMessage(
        user.telegramId,
        user.lang,
        newArticles.length + articlesScanned,
      );
      return;
    }

    let finalDigest = `📂 ${topic.title}`;

    if (articleDigests.length) {
      finalDigest += `\n\n${articleDigests.join('\n\n')}`;
    }

    if (externalContent) {
      finalDigest += `\n\n${externalContent}`;
    }

    if (powerNews) {
      finalDigest += `\n\n${powerNews}`;
    }

    await Promise.all([
      byCron
        ? this.redis.setDigest(topicId, articlesHash, languageCode, finalDigest, 60)
        : Promise.resolve(),
      this.send({
        chatId: user.telegramId,
        response: finalDigest,
        saveHistory: true,
      }),
      this.content.updateTopicUser(user.id, topicId, { lastResponseAt: new Date() }),
    ]);

    // Mark included articles as sent for future deduplication
    await async.eachLimit(newArticles, 30, async (a) => {
      await this.redis.markArticleSent({
        userId: user.id,
        topicId,
        articleId: a.id,
      });
    });
  }

  async sendNoNewsMessage(telegramId: string, lang: string, processedCount: number) {
    return this.send({
      chatId: telegramId,
      response: getUIByLang(lang).NEWS.NO_NEWS(processedCount),
      saveHistory: false,
    });
  }

  private async sendTopicDigest(ctx: any, topicId: string, user: any) {
    const topic = await this.content.getUserTopic(user.id, topicId);
    const UI = getUIByLang(user.lang);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      return;
    }

    // Get topic sources for parsing jobs
    const sources = await this.content.getTopicSources(topicId);

    // Create parsing jobs for all topic sources (similar to AIService.getNews)
    const childJobs = sources
      .filter((s) => s.type !== SourceType.REDDIT) // Filter out Reddit sources like in other places
      .map((source) => {
        return {
          name: EJobNames.PARSE_SOURCE,
          queueName: EQueueNames.PARSING,
          data: {
            url: source.url,
            since: source.lastParsed,
            userId: user.id,
          },
          opts: {
            removeOnComplete: true,
            removeOnFail: true,
            jobId: source.id,
          },
        } as const;
      });

    await this.safeEditMessage({
      ctx,
      text: UI.PROCESSING.DIGEST,
    });

    const messageId = ctx.update?.callback_query?.message?.message_id;

    // Queue digest job with parsing children
    await this.addSendDigestJob({
      topicId,
      user,
      force: false,
      children: childJobs,
      messageId,
    });
  }

  // Manage sources
  private async showManageSourcesMenu(ctx: any, topicId: string, user: any) {
    const topic = await this.content.getUserTopic(user.id, topicId);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    if (!topic) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      return;
    }

    const sources = await this.content.getTopicSources(topicId);

    if (sources.length === 0) {
      await ctx.editMessageText(UI.SOURCES_MENU.EMPTY, {
        reply_markup: keyboardBuilder.emptySources(topicId),
      });
      return;
    }

    await ctx.editMessageText(UI.SOURCES_MENU.TITLE(topic.title), {
      reply_markup: keyboardBuilder.manageSources(sources, topicId),
    });
  }

  // Remove source from topic
  private async showRemoveSourceConfirmation(
    ctx: any,
    sourceId: string,
    topicId: string,
    user: any,
  ) {
    const source = await this.content.getSourceById(sourceId);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    if (!source) {
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
      return;
    }

    await ctx.editMessageText(UI.REMOVE_SOURCE.CONFIRM(source.name || source.url), {
      reply_markup: keyboardBuilder.removeSourceConfirmation(sourceId, topicId),
    });
  }

  private async removeSourceFromTopic(ctx: any, sourceId: string, topicId: string, user: any) {
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    // Fork if not owner
    const isOwner = await this.content.isTopicOwner(user.id, topicId);
    if (!isOwner) {
      const fork = await this.content.forkTopicForUser(user.id, topicId);
      topicId = fork.id;
    }

    try {
      await this.content.unlinkTopicFromSource(topicId, sourceId);

      // Re-evaluate FREE plan limits – maybe topic can be enabled again
      if (user.plan === Plan.FREE) {
        await this.content.enforceFreePlanLimits(user.id);
      }

      await ctx.editMessageText(UI.REMOVE_SOURCE.SUCCESS, {
        reply_markup: keyboardBuilder.manageSources(
          await this.content.getTopicSources(topicId),
          topicId,
        ),
      });
    } catch (error) {
      this.logger.error('Error removing source from topic:', error);
      await ctx.editMessageText(UI.REMOVE_SOURCE.ERROR, {
        reply_markup: keyboardBuilder.manageSources(
          await this.content.getTopicSources(topicId),
          topicId,
        ),
      });
    }
  }

  // Delete topic
  private async showDeleteTopicConfirmation(ctx: any, topicId: string, user: any) {
    const topic = await this.content.getTopicById(topicId);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    if (!topic) {
      // В этом методе у нас нет доступа к user, поэтому оставляем ctx.reply
      await ctx.reply(UI.COMMON.ERROR);
      return;
    }

    await ctx.editMessageText(UI.DELETE_TOPIC.CONFIRM(topic.title), {
      reply_markup: keyboardBuilder.deleteTopicConfirmation(topicId),
    });
  }

  private async deleteTopic(ctx: any, topicId: string, user: any) {
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    try {
      const allowed = await this.content.userHasTopic(user.id, topicId);
      if (!allowed) {
        await this.send({
          chatId: user.telegramId,
          response: UI.COMMON.ERROR,
          saveHistory: false,
        });
        return;
      }

      const topic = await this.content.getTopicById(topicId);
      if (!topic) {
        await this.send({
          chatId: user.telegramId,
          response: UI.COMMON.ERROR,
          saveHistory: false,
        });
        return;
      }

      await this.content.removeUserFromTopic(user.id, topicId);

      await ctx.editMessageText(UI.DELETE_TOPIC.SUCCESS, {
        reply_markup: keyboardBuilder.mainMenu(),
      });
    } catch (error) {
      this.logger.error('Error removing topic link:', error);
      await ctx.editMessageText(UI.DELETE_TOPIC.ERROR, {
        reply_markup: keyboardBuilder.mainMenu(),
      });
    }
  }

  // Existing methods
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
    const job = await this.queue.add(
      EJobNames.SEND_MESSAGE,
      {
        chatId,
        userMessage,
        response,
        saveHistory,
        options,
      },
      { delay: 0, removeOnComplete: true, removeOnFail: true },
    );
    return job.id;
  }

  async sendMessage({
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
    const telegramOptions = {
      parse_mode: 'Markdown' as const,
      ...options,
    };

    if (saveHistory) {
      const newMessages = [
        userMessage ? { role: 'user' as const, content: userMessage } : null,
        { role: 'assistant' as const, content: response },
      ].filter(Boolean);
      this.redis.addMessages(chatId, newMessages);
    }

    try {
      await withRetry({
        operation: () => this.bot.telegram.sendMessage(chatId, response, telegramOptions),
      });
    } catch (error) {
      if (error.response.error_code === 400) {
        const converter = new showdown.Converter();
        if (
          telegramOptions.parse_mode === 'Markdown' ||
          telegramOptions.parse_mode === 'MarkdownV2'
        ) {
          const htmlMessage = converter.makeHtml(response);
          await this.bot.telegram.sendMessage(chatId, htmlMessage, {
            ...telegramOptions,
            parse_mode: 'HTML',
          });
        } else {
          const markdownMessage = converter.makeMarkdown(response);
          await this.bot.telegram.sendMessage(chatId, markdownMessage, {
            ...telegramOptions,
            parse_mode: 'Markdown',
          });
        }
      }
      throw error;
    }
  }

  private async typing(ctx: any) {
    try {
      await ctx.sendChatAction('typing');
    } catch (err) {
      this.logger.error(err);
    }
  }

  async registerOrGetUser(telegramUser: any) {
    try {
      const telegramId = telegramUser.id.toString();

      let user = await this.users.findByTelegramId(telegramId);
      const lang = user?.lang || telegramUser.language_code || 'ru';
      const UI = getUIByLang(lang);
      const keyboardBuilder = new KeyboardBuilder(lang);

      if (!user) {
        const userData = {
          telegramId,
          lang: lang,
          username: telegramUser.username,
          firstName: telegramUser.first_name,
          lastName: telegramUser.last_name,
        };
        await this.users.create(userData);
        user = await this.users.findByTelegramId(telegramId);

        this.logger.log(`New user registered: ${telegramId}`);
      }

      return user;
    } catch (error) {
      this.logger.error('Error registering/getting user:', error);
      throw error;
    }
  }

  private async handleAutoTopicInstruction(ctx: any, instruction: string, user: any) {
    // Re-use new topic creation flow (title will be generated automatically)
    await this.createTopic(ctx, user, null, instruction);
  }

  /* ---------- Subscription flow UI ---------- */
  private async showSubscriptionDurations(ctx: any, user: any) {
    const plans = await this.payments.getPlans([1, 3, 12]);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    await this.safeEditMessage({
      ctx,
      text: UI.SUBSCRIPTION.SELECT_DURATION,
      options: {
        reply_markup: keyboardBuilder.subscriptionDurations(plans),
      },
    });
  }

  private async showSubscriptionCurrencies(ctx: any, months: number, user: any) {
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    await this.safeEditMessage({
      ctx,
      text: UI.SUBSCRIPTION.SELECT_CURRENCY,
      options: {
        reply_markup: keyboardBuilder.subscriptionCurrencies(months),
      },
    });
  }

  private async createPaymentAndShowDetails(
    ctx: any,
    user: any,
    months: number,
    currency: ECurrencies,
  ) {
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);
    try {
      const network = this.payments.getCurrencyNetwork(currency);
      const currencyName = this.payments.getCurrencyName(currency);
      const planId = `m_premium_${months}`;
      const paymentRequest = await this.payments.createPaymentRequest({
        userId: user.id,
        subscriptionPlanId: planId,
        payCurrency: currency,
      });

      const payAddress = paymentRequest.payAddress;
      if (!payAddress) {
        await this.send({
          chatId: user.telegramId,
          response: UI.COMMON.ERROR,
          saveHistory: false,
        });
        return;
      }

      const amount = paymentRequest.amountCrypto;
      const message = UI.SUBSCRIPTION.PAYMENT_DETAILS(amount, currencyName, network || '');

      await this.safeEditMessage({
        ctx,
        text: message,
        options: {
          parse_mode: 'Markdown',
          disable_web_page_preview: true,
        },
      });
      await this.send({
        chatId: ctx.chat.id,
        response: payAddress,
        saveHistory: false,
      });
    } catch (error) {
      this.logger.error('Error creating payment request', error);
      await this.send({
        chatId: user.telegramId,
        response: UI.COMMON.ERROR,
        saveHistory: false,
      });
    }
  }

  /**
   * Sends premium activated message to user.
   */
  async notifyPremiumActivated(user: {
    telegramId: string;
    lang: string;
    planEndsAt: Date | null;
  }) {
    const UI = getUIByLang(user.lang);
    const endDate = user.planEndsAt ? user.planEndsAt.toISOString().split('T')[0] : '';
    const days = user.planEndsAt
      ? Math.ceil((user.planEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      : 0;

    const message = UI.SUBSCRIPTION.ACTIVATED(endDate, days);

    await this.send({
      chatId: user.telegramId,
      response: message,
      saveHistory: false,
    });
  }

  /**
   * Links an existing recommended source to a topic when the user selects it from suggestions.
   */
  private async addRecommendedSource(ctx: any, sourceId: string, topicId: string, user: any) {
    // Fork if not owner before linking
    const isOwner = await this.content.isTopicOwner(user.id, topicId);
    if (!isOwner) {
      const fork = await this.content.forkTopicForUser(user.id, topicId);
      topicId = fork.id;
    }
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);

    try {
      const source = await this.content.getSourceById(sourceId);
      if (!source) {
        await this.send({
          chatId: user.telegramId,
          response: UI.COMMON.ERROR,
          saveHistory: false,
        });
        return;
      }

      const existingLink = await this.content.getTopicSourceLink(topicId, source.id);
      if (existingLink) {
        await this.safeEditMessage({
          ctx,
          text: UI.ADD_SOURCE.SUCCESS(1),
        });
        // Clear pending state since the user has finished adding a source via recommendation
        await this.redis.deleteUserState(user.telegramId);
        return;
      }

      await this.content.linkTopicToSource(topicId, source.id);

      const childJobs =
        source.type !== SourceType.REDDIT
          ? [
              {
                name: EJobNames.PARSE_SOURCE,
                queueName: EQueueNames.PARSING,
                data: { url: source.url, topicId, userId: user.id },
                opts: {
                  removeOnComplete: true,
                  removeOnFail: true,
                  jobId: source.id,
                },
              },
            ]
          : [];

      await this.safeEditMessage({
        ctx,
        text: UI.ADD_SOURCE.SUCCESS(1),
        options: {
          reply_markup: keyboardBuilder.mainMenu(),
        },
      });

      const userTopic = await this.content.getUserTopic(user.id, topicId);

      // Check if this is the first source and send settings and digest

      if (userTopic?.sources.length === 1) {
        const messageId = ctx.update?.callback_query?.message?.message_id;
        await this.addSendDigestJob({
          topicId,
          user,
          force: false,
          children: childJobs,
          messageId,
        });
        await this.send({
          chatId: user.telegramId,
          response:
            UI.ADD_SOURCE.SUCCESS + '\n\n' + UI.TOPIC_SETTINGS.SCHEDULE(userTopic?.title || ''),
          options: {
            reply_markup: keyboardBuilder.topicSettingsModes(topicId),
          },
        });
      }

      // Clear pending state since the user has finished adding a source via recommendation
      await this.redis.deleteUserState(user.telegramId);
    } catch (error) {
      this.logger.error('Error adding recommended source:', error);
      await this.safeEditMessage({
        ctx,
        text: UI.ADD_SOURCE.ERROR,
        options: {
          reply_markup: keyboardBuilder.mainMenu(),
        },
      });
    }
  }

  private async handleLanguageSelection(ctx: any, data: LanguageAction) {
    const telegramUser = ctx.from;
    const telegramId = telegramUser?.id?.toString();
    if (!telegramId) return;

    const lang = data === LanguageAction.RU ? 'ru' : 'en';

    // Check if user is already registered
    let user = await this.users.findByTelegramId(telegramId);

    if (user) {
      // User is already registered - this is language change in settings
      await this.users.update(user.id, { lang });

      // Update UI and keyboard builder
      const UI = getUIByLang(lang);
      const keyboardBuilder = new KeyboardBuilder(lang);

      // Show success message and return to settings
      await this.safeEditMessage({
        ctx,
        text: UI.SETTINGS_HOME.LANGUAGE_CHANGED,
        options: {
          reply_markup: keyboardBuilder.settingsMain(),
        },
      });
      return;
    }

    // User not registered yet - this is initial registration flow
    // Retrieve possible referral payload saved in user state
    const userState = await this.redis.getUserState(telegramId);
    const payload = userState?.data?.payload;

    // Create new user
    await this.users.create({
      telegramId,
      lang,
      username: telegramUser.username,
      firstName: telegramUser.first_name,
      lastName: telegramUser.last_name,
    });

    user = await this.users.findByTelegramId(telegramId);

    if (!user) {
      this.logger.error('User registration failed during language selection.');
      return;
    }

    // Handle referral if exists
    if (payload) {
      try {
        await this.referrals.registerReferral(payload, {
          id: user.id,
          telegramId: user.telegramId,
          username: user.username,
          firstName: user.firstName,
          lastName: user.lastName,
          lang: user.lang,
        });
      } catch (err) {
        this.logger.error('Error registering referral after language selection:', err);
      }
    }

    // Clear user state
    await this.redis.deleteUserState(telegramId);

    // Continue with usual onboarding logic
    await this.sendWelcomeOrMainMenu(user);
  }

  private async sendWelcomeOrMainMenu(user: any) {
    const topics = await this.content.getUserTopics(user.id);
    const UI = getUIByLang(user.lang);
    const keyboardBuilder = new KeyboardBuilder(user.lang);

    if (topics.length === 0) {
      const predefinedIds = ['cmcxjuxqw000iv3tj5gljlmv9', 'cmcxjsa850005v3tju4i913wi'];
      const suggested = await this.content.getTopicsByIds(predefinedIds);

      await this.send({
        chatId: user.telegramId,
        response: UI.START_MESSAGE,
        saveHistory: false,
        options: {
          reply_markup: keyboardBuilder.onboardingTopics(
            suggested.map((t) => ({ id: t.id, title: t.title })),
          ),
          parse_mode: 'HTML',
        },
      });

      // Set state to capture the next user message as a topic instruction
      await this.redis.setUserState(user.telegramId, {
        action: 'auto_topic_instruction',
      });
    } else {
      await this.send({
        chatId: user.telegramId,
        response: UI.MAIN_MENU.TITLE,
        saveHistory: false,
        options: {
          reply_markup: keyboardBuilder.mainMenu(),
        },
      });
    }
  }

  async sendCuratedTopicsPDF(chatId: string) {
    // Get user for localization
    const user = await this.users.findByTelegramId(chatId);
    if (!user) {
      this.logger.error(`User not found for chatId: ${chatId}`);
      return;
    }
    const UI = getUIByLang(user.lang);
    try {
      // Path to PDF file (adjust path as needed)
      const pdfPath = path.join(process.cwd(), 'assets', 'BranFi.pdf');

      // Check if file exists
      if (!fs.existsSync(pdfPath)) {
        this.logger.error(`PDF file not found at path: ${pdfPath}`);
        return;
      }

      // Send PDF document
      await withRetry({
        operation: () =>
          this.bot.telegram.sendDocument(
            chatId,
            {
              source: fs.createReadStream(pdfPath),
              filename: 'BranFi-50-curated-topics.pdf',
            },
            {
              caption: UI.PDF.CURATED_SOURCES.TITLE,
              parse_mode: 'Markdown',
            },
          ),
      });

      this.logger.log(`PDF sent successfully to user: ${chatId}`);
    } catch (error) {
      this.logger.error('Error sending curated sources PDF:', error);
      await this.send({
        chatId,
        response: UI.PDF.CURATED_SOURCES.ERROR,
        saveHistory: false,
      });
    }
  }

  /**
   * Public method to send curated sources PDF (can be called from other services)
   */
  async sendPDFToUser(chatId: string) {
    try {
      await this.sendCuratedTopicsPDF(chatId);
    } catch (error) {
      this.logger.error('Error in sendPDFToUser:', error);
    }
  }
}
