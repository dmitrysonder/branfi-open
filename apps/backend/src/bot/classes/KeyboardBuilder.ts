import { InlineKeyboardMarkup } from 'telegraf/typings/core/types/typegram';
import { getUIByLang } from '@src/texts/ui';
import {
  MainMenuAction,
  TopicAction,
  CallbackData,
  SettingsMainAction,
  SubscriptionCallback,
  LanguageAction,
} from '@src/bot/bot.types';
import { SubscriptionPlan } from '@prisma/client';

import { UI_RU } from '@src/texts/locales/ru';
import { ECurrencies } from '@src/payments/payments.types';

// Simple helper type to represent minimal topic/source objects.
export interface SimpleTopic {
  id: string;
  title: string;
  disabled?: boolean;
}

export interface SimpleSource {
  id: string;
  name?: string | null;
  url: string;
}

/**
 * KeyboardBuilder centralises creation of Telegram inline keyboards
 * used across the BotService. This keeps the service logic concise
 * and UI changes in a single place.
 */
export class KeyboardBuilder {
  private UI: typeof UI_RU;
  constructor(lang: string) {
    this.UI = getUIByLang(lang || 'ru');
  }

  /* ---------- Main Menu ---------- */
  mainMenu(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.MAIN_MENU.BUTTONS.TOPICS,
            callback_data: MainMenuAction.TOPICS,
          },
        ],
        [
          {
            text: this.UI.MAIN_MENU.BUTTONS.SETTINGS,
            callback_data: MainMenuAction.SETTINGS,
          },
        ],
      ],
    };
  }

  /* ---------- Topics Menu ---------- */
  emptyTopics(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.TOPICS_MENU.BUTTONS.CREATE_TOPIC,
            callback_data: TopicAction.CREATE_TOPIC,
          },
        ],
        [
          {
            text: this.UI.TOPICS_MENU.BUTTONS.GET_PDF_STREAMS,
            callback_data: SettingsMainAction.PLAN,
          },
        ],
        [
          {
            text: this.UI.TOPICS_MENU.BUTTONS.BACK,
            callback_data: MainMenuAction.MAIN_MENU,
          },
        ],
      ],
    };
  }

  topicsList(topics: SimpleTopic[]): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        ...topics.map((topic) => [
          {
            text: `📂 ${topic.title} ${topic.disabled ? '🔒' : ''}`,
            callback_data: CallbackData.topicView(topic.id),
          },
        ]),
        [
          {
            text: this.UI.TOPICS_MENU.BUTTONS.CREATE_TOPIC,
            callback_data: TopicAction.CREATE_TOPIC,
          },
        ],
        [
          {
            text: this.UI.TOPICS_MENU.BUTTONS.GET_PDF_STREAMS,
            callback_data: SettingsMainAction.PLAN,
          },
        ],
        [
          {
            text: this.UI.TOPICS_MENU.BUTTONS.BACK,
            callback_data: MainMenuAction.MAIN_MENU,
          },
        ],
      ],
    };
  }

  /* ---------- Choose topic for instruction editing ---------- */
  editInstructionTopics(topics: SimpleTopic[]): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        ...topics.map((topic) => [
          {
            text: topic.title,
            callback_data: CallbackData.topicEditInstruction(topic.id),
          },
        ]),
        [
          {
            text: this.UI.COMMON.BACK,
            callback_data: MainMenuAction.MAIN_MENU,
          },
        ],
      ],
    };
  }

  /* ---------- Topic View ---------- */
  topicView(topicId: string, powerSearch: boolean = true): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.TOPIC_VIEW.BUTTONS.SEND,
            callback_data: CallbackData.topicSend(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_VIEW.BUTTONS.SCHEDULE,
            callback_data: CallbackData.settingsTopic(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_VIEW.BUTTONS.EDIT_INSTRUCTION,
            callback_data: CallbackData.topicEditInstruction(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_VIEW.BUTTONS.MANAGE_SOURCES,
            callback_data: CallbackData.topicManage(topicId),
          },
        ],
        [
          {
            text: powerSearch
              ? this.UI.TOPIC_VIEW.BUTTONS.POWER_SEARCH_ON
              : this.UI.TOPIC_VIEW.BUTTONS.POWER_SEARCH_OFF,
            callback_data: CallbackData.topicPowerSearch(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_VIEW.BUTTONS.DELETE_TOPIC,
            callback_data: CallbackData.topicDelete(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_VIEW.BUTTONS.BACK,
            callback_data: MainMenuAction.TOPICS,
          },
        ],
      ],
    };
  }

  /* ---------- Add Source flow ---------- */
  addSourceSelectTopic(topics: SimpleTopic[]): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        ...topics.map((topic) => [
          {
            text: topic.title,
            callback_data: CallbackData.sourceSelectTopic(topic.id),
          },
        ]),
        [
          {
            text: this.UI.COMMON.BACK,
            callback_data: MainMenuAction.MAIN_MENU,
          },
        ],
      ],
    };
  }

  /* ---------- Manage Sources ---------- */
  emptySources(topicId: string): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.SOURCES_MENU.BUTTONS.ADD_SOURCE,
            callback_data: CallbackData.topicAddSource(topicId),
          },
        ],
        [
          {
            text: this.UI.SOURCES_MENU.BUTTONS.BACK,
            callback_data: CallbackData.topicView(topicId),
          },
        ],
      ],
    };
  }

  /* ---------- Recommended Sources ---------- */
  recommendedSources(sources: SimpleSource[], topicId: string): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        ...sources.map((source) => [
          {
            text: source.name || source.url,
            callback_data: CallbackData.sourcePick(source.id, topicId),
          },
        ]),
        [
          {
            text: this.UI.SOURCES_MENU.BUTTONS.BACK,
            callback_data: CallbackData.topicManage(topicId),
          },
        ],
      ],
    };
  }

  manageSources(sources: SimpleSource[], topicId: string): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        ...sources.map((source) => [
          {
            text: `🗑️ ${source.name || source.url}`,
            callback_data: CallbackData.sourceRemove(source.id, topicId),
          },
        ]),
        [
          {
            text: this.UI.SOURCES_MENU.BUTTONS.ADD_SOURCE,
            callback_data: CallbackData.topicAddSource(topicId),
          },
        ],
        [
          {
            text: this.UI.SOURCES_MENU.BUTTONS.BACK,
            callback_data: CallbackData.topicView(topicId),
          },
        ],
      ],
    };
  }

  /* ---------- Language Selection ---------- */
  languageSelection(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: '🇷🇺 Русский',
            callback_data: LanguageAction.RU,
          },
          {
            text: '🇬🇧 English',
            callback_data: LanguageAction.EN,
          },
        ],
      ],
    };
  }

  /* ---------- Onboarding suggested topics ---------- */
  onboardingTopics(topics: SimpleTopic[]): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        ...topics.map((t) => [
          {
            text: `[${t.title}]`,
            callback_data: CallbackData.predefinedTopicAdd(t.id),
          },
        ]),
      ],
    };
  }

  /* ---------- Remove Source ---------- */
  removeSourceConfirmation(sourceId: string, topicId: string): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.REMOVE_SOURCE.BUTTONS.CONFIRM,
            callback_data: CallbackData.sourceConfirm(sourceId, topicId),
          },
        ],
        [
          {
            text: this.UI.REMOVE_SOURCE.BUTTONS.CANCEL,
            callback_data: CallbackData.topicManage(topicId),
          },
        ],
      ],
    };
  }

  /* ---------- Delete Topic ---------- */
  deleteTopicConfirmation(topicId: string): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.DELETE_TOPIC.BUTTONS.CONFIRM,
            callback_data: CallbackData.topicDeleteConfirm(topicId),
          },
        ],
        [
          {
            text: this.UI.DELETE_TOPIC.BUTTONS.CANCEL,
            callback_data: CallbackData.topicView(topicId),
          },
        ],
      ],
    };
  }

  /* ---------- Settings ---------- */
  settingsTopics(topics: SimpleTopic[]): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        ...topics.map((topic) => [
          {
            text: topic.title,
            callback_data: CallbackData.settingsTopic(topic.id),
          },
        ]),
        [
          {
            text: this.UI.SETTINGS_MENU.BUTTONS.BACK,
            callback_data: MainMenuAction.SETTINGS,
          },
        ],
      ],
    };
  }

  topicSettingsModes(topicId: string): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.TOPIC_SETTINGS.MODES.ON_DEMAND,
            callback_data: CallbackData.settingsModeDemand(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_SETTINGS.MODES.REALTIME,
            callback_data: CallbackData.settingsModeRealtime(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_SETTINGS.MODES.SCHEDULE,
            callback_data: CallbackData.settingsModeSchedule(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_SETTINGS.BUTTONS.BACK,
            callback_data: CallbackData.topicView(topicId),
          },
        ],
      ],
    };
  }

  scheduleFrequencies(topicId: string): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAILY,
            callback_data: CallbackData.settingsScheduleDaily(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.WEEKLY,
            callback_data: CallbackData.settingsScheduleWeekly(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_SETTINGS.BUTTONS.BACK,
            callback_data: CallbackData.settingsTopic(topicId),
          },
        ],
      ],
    };
  }

  scheduleDayOptions(topicId: string): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS.MONDAY,
            callback_data: CallbackData.settingsDayMonday(topicId),
          },
          {
            text: this.UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS.TUESDAY,
            callback_data: CallbackData.settingsDayTuesday(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS.WEDNESDAY,
            callback_data: CallbackData.settingsDayWednesday(topicId),
          },
          {
            text: this.UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS.THURSDAY,
            callback_data: CallbackData.settingsDayThursday(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS.FRIDAY,
            callback_data: CallbackData.settingsDayFriday(topicId),
          },
          {
            text: this.UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS.SATURDAY,
            callback_data: CallbackData.settingsDaySaturday(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_SETTINGS.SCHEDULE_SETTINGS.DAYS.SUNDAY,
            callback_data: CallbackData.settingsDaySunday(topicId),
          },
        ],
        [
          {
            text: this.UI.TOPIC_SETTINGS.BUTTONS.BACK,
            callback_data: CallbackData.settingsTopic(topicId),
          },
        ],
      ],
    };
  }

  /* ---------- Simple Back Keyboards ---------- */
  backToMainMenu(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.COMMON.BACK,
            callback_data: MainMenuAction.MAIN_MENU,
          },
        ],
      ],
    };
  }

  realtimeMode(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.TOPIC_SETTINGS.BUTTONS.BACK,
            callback_data: MainMenuAction.SETTINGS,
          },
        ],
      ],
    };
  }

  demandMode(): InlineKeyboardMarkup {
    return this.realtimeMode();
  }

  /* ---------- Settings Main ---------- */
  settingsMain(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.SETTINGS_HOME.BUTTONS.PLAN,
            callback_data: SettingsMainAction.PLAN,
          },
        ],
        [
          {
            text: this.UI.SETTINGS_HOME.BUTTONS.INVITE,
            callback_data: SettingsMainAction.INVITE,
          },
        ],
        [
          {
            text: this.UI.SETTINGS_HOME.BUTTONS.LANGUAGE,
            callback_data: SettingsMainAction.LANGUAGE,
          },
        ],
        [
          {
            text: this.UI.SETTINGS_HOME.BUTTONS.BACK,
            callback_data: MainMenuAction.MAIN_MENU,
          },
        ],
      ],
    };
  }

  /* ---------- Language Selection in Settings ---------- */
  languageSelectionSettings(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: '🇷🇺 Русский',
            callback_data: LanguageAction.RU,
          },
          {
            text: '🇺🇸 English',
            callback_data: LanguageAction.EN,
          },
        ],
        [
          {
            text: this.UI.SETTINGS_HOME.BUTTONS.BACK,
            callback_data: MainMenuAction.SETTINGS,
          },
        ],
      ],
    };
  }

  /* ---------- Back to Settings ---------- */
  backToSettings(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: this.UI.COMMON.BACK,
            callback_data: MainMenuAction.SETTINGS,
          },
        ],
      ],
    };
  }

  /* ---------- Subscription / Plan ---------- */
  /**
   * Builds inline keyboard for the subscription/plan info screen.
   *
   * @param hasPremium Indicates whether user currently has an active Premium plan.
   */
  planInfo(hasPremium = false): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          {
            text: hasPremium
              ? this.UI.SETTINGS_HOME.PLAN_BUTTONS.EXTEND
              : this.UI.SETTINGS_HOME.PLAN_BUTTONS.BUY,
            callback_data: SubscriptionCallback.buy(),
          },
        ],
        [
          {
            text: this.UI.COMMON.BACK,
            callback_data: MainMenuAction.SETTINGS,
          },
        ],
      ],
    };
  }

  subscriptionDurations(plans: SubscriptionPlan[]): InlineKeyboardMarkup {
    // Determine base monthly price using the 1-month plan (if available)
    const oneMonthPlan = plans.find((p) => p.months === 1);
    const basePriceCents = oneMonthPlan?.priceUsdCents;

    return {
      inline_keyboard: [
        ...plans.map((p) => {
          const monthsLabel = `${p.months} ${this.UI.SUBSCRIPTION.MONTHS_LABEL(p.months)}`;
          const priceUsd = (p.priceUsdCents / 100).toFixed(0);

          let buttonText = `${monthsLabel} $${priceUsd}`;

          if (basePriceCents && p.months > 1) {
            const originalPriceCents = basePriceCents * p.months;
            if (originalPriceCents > p.priceUsdCents) {
              const discountPercent = Math.round(
                ((originalPriceCents - p.priceUsdCents) / originalPriceCents) * 100,
              );
              buttonText += ` (-${discountPercent}%)`;
            }
          }

          return [
            {
              text: buttonText,
              callback_data: SubscriptionCallback.duration(p.months),
            },
          ];
        }),
        [
          {
            text: this.UI.COMMON.BACK,
            callback_data: SettingsMainAction.PLAN,
          },
        ],
      ],
    };
  }

  getSupportedCurrencies(): { label: string; value: ECurrencies }[] {
    return [
      { label: 'USDT (Tron)', value: ECurrencies.USDTTRC20 },
      { label: 'USDT (Ethereum)', value: ECurrencies.USDTERC20 },
      { label: 'USDC (Ethereum)', value: ECurrencies.USDC },
      { label: 'USDT (Binance Smart Chain)', value: ECurrencies.USDTBSC },
      { label: 'USDC (Binance Smart Chain)', value: ECurrencies.USDCBSC },
      { label: 'USDC (Solana)', value: ECurrencies.USDCSOL },
      { label: 'USDT (Solana)', value: ECurrencies.USDTSOL },
      { label: 'TON', value: ECurrencies.TON },
      { label: 'BNB', value: ECurrencies.BNBBSC },
      { label: 'ETH', value: ECurrencies.ETH },
      { label: 'BTC', value: ECurrencies.BTC },
      { label: 'TRX', value: ECurrencies.TRX },
    ];
  }

  subscriptionCurrencies(months: number): InlineKeyboardMarkup {
    const currencies = this.getSupportedCurrencies();
    return {
      inline_keyboard: [
        ...currencies.map((c) => [
          { text: c.label, callback_data: SubscriptionCallback.currency(months, c.value) },
        ]),
        [
          // Back to duration selection instead of looping in currency screen
          { text: this.UI.COMMON.BACK, callback_data: SubscriptionCallback.buy() },
        ],
      ],
    };
  }
}
