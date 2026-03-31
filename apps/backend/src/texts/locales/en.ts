import { UI_RU } from '@src/texts/locales/ru';

export const UI_EN: typeof UI_RU = {
  NEWS: {
    NO_NEWS: (processedCount: number) => `Topic is empty. Processed ${processedCount} articles.`,
    NO_TOPIC: 'Topic not found',
  },
  MAIN_MENU: {
    TITLE: 'Main Menu',
    BUTTONS: {
      ADD_STREAM: '➕ Add Stream',
      TOPICS: '📂 Topics',
      SETTINGS: '⚙️ Settings',
    },
  },
  TOPICS_MENU: {
    TITLE: 'Manage Topics',
    EMPTY: 'You have no topics yet. Create your first topic!',
    BUTTONS: {
      CREATE_TOPIC: '➕ Create Topic',
      GET_PDF_STREAMS: '🎁 Get PDF "50 Curated Topics"',
      BACK: '⬅️ Back',
    },
  },
  CREATE_TOPIC: {
    TITLE: 'Create New Topic',
    ENTER_NAME: 'Enter the topic name:',
    ENTER_INSTRUCTION: 'Enter an instruction for the topic:',
    SUCCESS: (topicName: string) => `✅ Topic "${topicName}" created successfully!`,
    ERROR: '❌ Error creating topic',
    TEST_SOURCE: '',
  },
  PROCESSING_TOPIC: {
    FIRST: '_⌛ Creating topic..._',
    FIRST_2: '_🧠 Searching for sources in the database..._',
    SECOND: '_🔍 Picking sources recommendations..._',
    THIRD: (count: number, total: number) => `_📰 Validating sources... (${count}/${total})_`,
  },
  TOPIC_VIEW: {
    TITLE: (name: string) => `Topic: ${name}`,
    INSTRUCTION: (instruction: string) => `🧠 Instruction: ${instruction}`,
    SOURCES_COUNT: (count: number) => `📰 Sources: ${count}`,
    ARTICLES_COUNT: (count: number) => `📄 Articles: ${count}`,
    BUTTONS: {
      SEND: '📤 Send',
      EDIT_INSTRUCTION: '🧠 Edit Instruction',
      SCHEDULE: '📅 Schedule',
      MANAGE_SOURCES: '📰 Manage Sources',
      POWER_SEARCH_ON: '🔍 Perplexity - on',
      POWER_SEARCH_OFF: '🔍 Perplexity - off',
      DELETE_TOPIC: '🗑️ Delete Topic',
      BACK: '⬅️ Back',
    },
  },
  EDIT_INSTRUCTION: {
    SELECT_TOPIC: 'Select a topic to change its instruction:',
    CURRENT: (instruction: string) => `Current instruction:\n*${instruction}*`,
    ENTER_NEW: 'Enter a new instruction:',
    SUCCESS: '✅ Instruction updated! Generating new digest...',
    ERROR: '❌ Error updating instruction',
  },
  SOURCES_MENU: {
    TITLE: (topicName: string) => `Sources for topic: ${topicName}`,
    EMPTY: 'Add sources',
    BUTTONS: {
      ADD_SOURCE: '➕ Add Source',
      AUTO_PICK: '🧠 Auto pick',
      REMOVE_SOURCE: '🗑️ Remove Source',
      BACK: '⬅️ Back',
    },
  },
  ADD_SOURCE: {
    SELECT_TOPIC: 'Select a topic to add a source:',
    ENTER_URL: 'Enter name or links of sources:',
    TYPES: {
      RSS: '📡 RSS Feed',
      TG: '💬 Telegram Channel',
      REDDIT: '🔴 Reddit',
      SITE: '🌐 Website',
    },
    SUCCESS: (count: number) => `✅ Sources added: ${count}`,
    ERROR: '❌ Error adding source',
    INVALID_URL: '❌ Invalid URL',
    RSS_NOT_FOUND: '❌ Failed to add sources',
    DETECTING: '🔍 Validating sources...',
    RECOMMENDATION_HINT: 'or choose from suggested:',
    SEARCHING: '🔍 Searching for sources...',
    DETECTED: (type: string) => `✅ Type detected: ${type}`,
    AUTO_SUCCESS: (count: number) => `✅ Picked ${count} sources`,
  },
  REMOVE_SOURCE: {
    SELECT: 'Select a source to remove:',
    CONFIRM: (sourceName: string) => `Are you sure you want to remove the source "${sourceName}"?`,
    SUCCESS: '✅ Source removed!',
    ERROR: '❌ Error removing source',
    BUTTONS: {
      CONFIRM: '✅ Yes, remove',
      CANCEL: '❌ Cancel',
    },
  },
  DELETE_TOPIC: {
    CONFIRM: (topicName: string) =>
      `Are you sure you want to delete the topic "${topicName}"?\n\n⚠️ This action cannot be undone. All related sources and articles will also be deleted.`,
    SUCCESS: '✅ Topic deleted!',
    ERROR: '❌ Error deleting topic',
    BUTTONS: {
      CONFIRM: '🗑️ Yes, delete',
      CANCEL: '❌ Cancel',
    },
  },
  SETTINGS_MENU: {
    TITLE: 'Notification Settings',
    DESCRIPTION: 'Select a topic to configure notifications:',
    EMPTY: 'Create a topic first to configure notifications',
    BUTTONS: {
      BACK: '⬅️ Back',
    },
  },
  TOPIC_SETTINGS: {
    SCHEDULE: (topicName: string) => `How do you want to receive the digest "${topicName}"?`,
    CURRENT_MODE: (mode: string) => `📢 Current mode: ${mode}`,
    SELECT_MODE: 'Select notification mode:',
    MODES: {
      SCHEDULE: '📅 Scheduled',
      REALTIME: '🔔 Real-time',
      ON_DEMAND: '👆 On demand',
    },
    SCHEDULE_SETTINGS: {
      TITLE: 'Schedule Settings',
      FREQUENCY: 'Select frequency:',
      DAILY: '📅 Daily',
      WEEKLY: '📅 Weekly',
      DAY: 'Select day of the week:',
      TIME_INPUT:
        'Enter notification time in HH:MM format\n\n*Examples:*\n• 09:00 - morning\n• 15:30 - afternoon\n• 20:00 - evening\n\n⚠️ Use 24-hour format',
      DAILY_AT: 'Daily at',
      WEEKLY_ON: 'Weekly on',
      AT: 'at',
      INVALID_TIME: '❌ Invalid time format. Use HH:MM (e.g., 09:00, 15:30)',
      TIMEZONE_INPUT:
        'To set up schedule correctly, please specify your UTC offset\n\n*Examples:*\n• +3 - Moscow\n• +2 - Kyiv\n• -5 - New York\n• +9 - Tokyo\n\n⚠️ Use format: +number or -number',
      INVALID_TIMEZONE: '❌ Invalid timezone format. Use format +2, -3, +6 etc.',
      TIMEZONE_SAVED: '✅ Timezone saved!',
      DAYS: {
        MONDAY: '📅 Monday',
        TUESDAY: '📅 Tuesday',
        WEDNESDAY: '📅 Wednesday',
        THURSDAY: '📅 Thursday',
        FRIDAY: '📅 Friday',
        SATURDAY: '📅 Saturday',
        SUNDAY: '📅 Sunday',
      },
      DAYS_SHORT: {
        MONDAY: 'on Mondays',
        TUESDAY: 'on Tuesdays',
        WEDNESDAY: 'on Wednesdays',
        THURSDAY: 'on Thursdays',
        FRIDAY: 'on Fridays',
        SATURDAY: 'on Saturdays',
        SUNDAY: 'on Sundays',
      },
    },
    ACTIVATED: (mode: string, topicName: string) =>
      `${mode} mode activated for topic "${topicName}"`,
    SUCCESS: '✅ Settings saved!',
    BUTTONS: {
      BACK: '⬅️ Back',
    },
  },
  COMMON: {
    CANCEL: '❌ Cancel',
    BACK: '⬅️ Back',
    CONFIRM: '✅ Confirm',
    LOADING: '⏳ Loading...',
    ERROR: '❌ An error occurred. Please try again.',
    UNAUTHORIZED: '❌ Please register first',
    NEW_REFERRAL: (name: string) => `${name} joined using your link! 🎉`,
  },
  LIMITS: {
    TOPICS_LIMIT_REACHED: (max: number) => `⚠️ Topic limit reached (${max}).`,
    SOURCES_LIMIT_REACHED: (max: number) => `⚠️ Source limit reached (${max}).`,
  },
  COMMANDS: {
    START: '/start - Start using the bot',
    MENU: '/menu - Open main menu',
    HELP: '/help - Help',
  },
  COMMAND_DESCRIPTIONS: {
    START: 'Start using the bot',
    MENU: 'Open main menu',
    HELP: 'Show help',
  },
  START_MESSAGE: `Welcome! 👋\n\nI will read news and articles for you, according to your instructions, and provide a customizable result.\n\nYou can:\n• Create topics with instructions\n• Add sources\n• Configure notifications\n• Get personalized digests\n\nPress /menu to get started`,
  HELP_MESSAGE: `📖 Help\n\n<b>How to use the bot:</b>\n\n1️⃣ <b>Create a topic</b> - define your area of interest or result format\n2️⃣ <b>Add sources</b> - RSS, Telegram channels, Reddit\n3️⃣ <b>Configure notifications</b> - choose when to receive news\n4️⃣ <b>Get digests</b> - personalized selections\n\n<b>Good instruction examples for topics:</b>\n• "Look for new startup ideas"\n• "Send all news about new immigration laws in Spain"\n• "Send only good news about the war in Ukraine"\n\nUse /menu to access all features.`,
  SETTINGS_HOME: {
    TITLE: 'Settings',
    BUTTONS: {
      TOPICS: '📂 Topics',
      PLAN: '💳 Subscription',
      INVITE: '🤝 Invite a friend +1 week Premium',
      LANGUAGE: '🌍 Language',
      BACK: '⬅️ Back',
    },
    PLAN_INFO:
      'You are on the free plan. Support the project or unlock additional features by upgrading and you will receive \n🎁 *PDF file* with 50-curated topics for tracking jobs, trading signals, technology news and much more.',
    PLAN_BUTTONS: {
      BUY: '💳 Buy Premium',
      EXTEND: '🔄 Extend',
    },
    INVITE_INFO: (link: string) =>
      `Invite friends and get a 1 week Premium for free! Your link: ${link}`,
    LANGUAGE_INFO: 'Select interface language:',
    LANGUAGE_CHANGED: 'Language changed! 🌍',
  },
  PROCESSING: {
    DIGEST: `⌛ Collecting digest ...`,
    CUSTOM_NEWS: (prompt: string) => `⌛ Collecting news for prompt "${prompt}"`,
    DIGEST_ARTICLES_STEP: `📄 Searching for articles in the database ...`,
    DIGEST_LANGUAGE_STEP: `🌍 Determining language ...`,
    DIGEST_REDDIT_STEP: `🔴 Searching for posts in Reddit ...`,
    DIGEST_EXTERNAL_STEP: (powerSearch: boolean) =>
      `🌐 Searching for articles in other sources ${powerSearch ? 'and Perplexity' : ''} ...`,
    DIGEST_FINAL_STEP: `🧠 Forming the result ...`,
  },
  SUBSCRIPTION: {
    TITLE: 'Premium Subscription',
    SELECT_DURATION: 'Select subscription duration:',
    MONTHS_LABEL: (n: number): string => (n === 1 ? 'month' : 'months'),
    SELECT_CURRENCY: 'Select payment currency (For non-crypto payment, write @angelikabali)',
    PAYMENT_DETAILS: (amount: number, currency: string, network: string) =>
      `💳 Payment details\n\nNetwork (!): *${network}*\nSend *${amount} ${currency.toUpperCase()}* to the address below.\n\nAfter confirmation, Premium will be activated automatically. If you have any issues, write @angelikabali`,
    ACTIVATED: (date: string, days: number) =>
      `✅ Premium activated until *${date}* (${days} days) 🎉\n\nSupport the project by subscribing and you will receive a \n🎁 *PDF file with 50 topics* hand-picked for tracking jobs, trading signals, technology news and much more.`,
    EXPIRING_SOON: '⚠️ Your Premium plan will expire in 24 hours. Would you like to extend it?',
    PAYWALL: '🔒 Assistant answers and search in the internet are available only in the premium version',
  },
  REFERRAL: {
    NEW: (name: string) => `${name} joined using your link! 🎉`,
  },
  USAGE: {
    LIMIT_REACHED: (date: string) =>
      `⚠️ Daily OpenAI usage limit of $0.25 reached. It will reset on ${date} UTC.`,
  },

  // PDF files
  PDF: {
    CURATED_SOURCES: {
      TITLE: '📋 50 Curated Info Streams',
      ERROR: '❌ Error sending PDF file',
    },
  },
};
