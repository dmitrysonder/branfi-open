// Main menu actions
export enum MainMenuAction {
  MAIN_MENU = 'main_menu',
  TOPICS = 'topics',
  SETTINGS = 'settings',
}

// New: Settings main menu actions
export enum SettingsMainAction {
  TOPICS = 'settings_topics',
  PLAN = 'settings_plan',
  INVITE = 'settings_invite',
  LANGUAGE = 'settings_language',
}

// Topic actions
export enum TopicAction {
  CREATE_TOPIC = 'create_topic',
  VIEW = 'topic_view',
  ADD_SOURCE = 'topic_add_source',
  DELETE = 'topic_delete',
}

// Settings actions
export enum SettingsAction {
  TOPIC = 'settings_topic',
  MODE_SCHEDULE = 'settings_mode_schedule',
  MODE_REALTIME = 'settings_mode_realtime',
  MODE_DEMAND = 'settings_mode_demand',
  SCHEDULE_DAILY = 'settings_schedule_daily',
  SCHEDULE_WEEKLY = 'settings_schedule_weekly',
  DAY_MONDAY = 'settings_day_monday',
  DAY_TUESDAY = 'settings_day_tuesday',
  DAY_WEDNESDAY = 'settings_day_wednesday',
  DAY_THURSDAY = 'settings_day_thursday',
  DAY_FRIDAY = 'settings_day_friday',
  DAY_SATURDAY = 'settings_day_saturday',
  DAY_SUNDAY = 'settings_day_sunday',
}

// Source actions
export enum SourceAction {
  SELECT_TOPIC = 'source_select_topic',
  AUTO_PICK = 'source_auto_pick',
}

// Short prefixes for compact callback data
export enum ShortAction {
  TOPIC_EDIT_INSTRUCTION = 'tei_', // topic edit instruction
  TOPIC_MANAGE = 'tm_', // topic manage sources
  TOPIC_DELETE = 'td_', // topic delete confirmation
  TOPIC_SEND = 'ts_', // topic send digest
  TOPIC_POWER_SEARCH = 'tps_', // topic power search toggle
  SOURCE_REMOVE = 'sr_', // source remove confirmation
  SOURCE_CONFIRM = 'src_', // source confirm removal
  SOURCE_PICK = 'sp_', // pick recommended source
}

// Subscription / Payments actions
export enum SubscriptionAction {
  BUY = 'subscription_buy',
  DURATION = 'subscription_duration',
  CURRENCY = 'subscription_currency',
}

// New: Language selection actions
export enum LanguageAction {
  RU = 'lang_ru',
  EN = 'lang_en',
}

// Predefined topics (onboarding)
export enum PredefinedTopicAction {
  ADD = 'add',
}

// Helper functions for building callback data with parameters
export const CallbackData = {
  // Topic actions
  topicView: (topicId: string) => `${TopicAction.VIEW}_${topicId}`,
  topicAddSource: (topicId: string) => `${TopicAction.ADD_SOURCE}_${topicId}`,
  topicDelete: (topicId: string) => `${TopicAction.DELETE}_${topicId}`,

  // Short actions
  topicEditInstruction: (topicId: string) => `${ShortAction.TOPIC_EDIT_INSTRUCTION}${topicId}`,
  topicManage: (topicId: string) => `${ShortAction.TOPIC_MANAGE}${topicId}`,
  topicDeleteConfirm: (topicId: string) => `${ShortAction.TOPIC_DELETE}${topicId}`,
  topicSend: (topicId: string) => `${ShortAction.TOPIC_SEND}${topicId}`,
  topicPowerSearch: (topicId: string) => `${ShortAction.TOPIC_POWER_SEARCH}${topicId}`,

  // Source actions
  sourceSelectTopic: (topicId: string) => `${SourceAction.SELECT_TOPIC}_${topicId}`,
  sourceRemove: (sourceId: string, topicId: string) =>
    `${ShortAction.SOURCE_REMOVE}${sourceId}_${topicId}`,
  sourceConfirm: (sourceId: string, topicId: string) =>
    `${ShortAction.SOURCE_CONFIRM}${sourceId}_${topicId}`,
  sourcePick: (sourceId: string, topicId: string) => `${ShortAction.SOURCE_PICK}${sourceId}_${topicId}`,

  // Predefined topics onboarding
  predefinedTopicAdd: (topicId: string) => `${PredefinedTopicAction.ADD}_${topicId}`,

  // Settings actions
  settingsTopic: (topicId: string) => `${SettingsAction.TOPIC}_${topicId}`,
  settingsModeSchedule: (topicId: string) => `${SettingsAction.MODE_SCHEDULE}_${topicId}`,
  settingsModeRealtime: (topicId: string) => `${SettingsAction.MODE_REALTIME}_${topicId}`,
  settingsModeDemand: (topicId: string) => `${SettingsAction.MODE_DEMAND}_${topicId}`,
  settingsScheduleDaily: (topicId: string) => `${SettingsAction.SCHEDULE_DAILY}_${topicId}`,
  settingsScheduleWeekly: (topicId: string) => `${SettingsAction.SCHEDULE_WEEKLY}_${topicId}`,

  // Schedule day actions
  settingsDayMonday: (topicId: string) => `${SettingsAction.DAY_MONDAY}_${topicId}`,
  settingsDayTuesday: (topicId: string) => `${SettingsAction.DAY_TUESDAY}_${topicId}`,
  settingsDayWednesday: (topicId: string) => `${SettingsAction.DAY_WEDNESDAY}_${topicId}`,
  settingsDayThursday: (topicId: string) => `${SettingsAction.DAY_THURSDAY}_${topicId}`,
  settingsDayFriday: (topicId: string) => `${SettingsAction.DAY_FRIDAY}_${topicId}`,
  settingsDaySaturday: (topicId: string) => `${SettingsAction.DAY_SATURDAY}_${topicId}`,
  settingsDaySunday: (topicId: string) => `${SettingsAction.DAY_SUNDAY}_${topicId}`,
} as const;

export const SubscriptionCallback = {
  buy: () => SubscriptionAction.BUY,
  duration: (months: number) => `${SubscriptionAction.DURATION}_${months}`,
  currency: (months: number, currency: string) => `${SubscriptionAction.CURRENCY}_${months}_${currency}`,
} as const;
