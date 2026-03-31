export const UI_RU = {
  // Главное меню
  MAIN_MENU: {
    TITLE: 'Главное меню',
    BUTTONS: {
      ADD_STREAM: '➕ Добавить поток',
      TOPICS: '📂 Потоки',
      SETTINGS: '⚙️ Настройки',
    },
  },

  // Меню потоков
  TOPICS_MENU: {
    TITLE: 'Управление потоками',
    EMPTY: 'У вас пока нет потоков. Создайте первый поток!',
    BUTTONS: {
      CREATE_TOPIC: '➕ Создать поток',
      GET_PDF_STREAMS: '🎁 Получить PDF "50 потоков"',
      BACK: '⬅️ Назад',
    },
  },

  // Создание темы
  CREATE_TOPIC: {
    TITLE: 'Создание нового потока',
    ENTER_NAME: 'Введите название потока:',
    ENTER_INSTRUCTION: 'Введите инструкцию для потока:',
    SUCCESS: (topicName: string) => `✅ Поток "${topicName}" успешно создан!`,
    ERROR: '❌ Ошибка при создании потока',
    TEST_SOURCE: '',
  },

  PROCESSING_TOPIC: {
    FIRST: '_⌛ Создаю поток..._',
    FIRST_2: '_🧠 Ищу источники в базе..._',
    SECOND: '_🔍 Подбираю дополнительные источники..._',
    THIRD: (count: number, total: number) => `_📰 Валидирую источники... (${count}/${total})_`,
  },

  // Просмотр темы
  TOPIC_VIEW: {
    TITLE: (name: string) => `Поток: ${name}`,
    INSTRUCTION: (instruction: string) => `🧠 Инструкция: ${instruction}`,
    SOURCES_COUNT: (count: number) => `📰 Источников: ${count}`,
    ARTICLES_COUNT: (count: number) => `📄 Статей: ${count}`,
    BUTTONS: {
      SEND: '📤 Прислать',
      EDIT_INSTRUCTION: '🧠 Изменить инструкцию',
      SCHEDULE: '📅 Расписание',
      MANAGE_SOURCES: '📰 Управление источниками',
      POWER_SEARCH_ON: '🔍 Perplexity - on',
      POWER_SEARCH_OFF: '🔍 Perplexity - off',
      DELETE_TOPIC: '🗑️ Удалить поток',
      BACK: '⬅️ Назад',
    },
  },

  // Редактирование инструкции
  EDIT_INSTRUCTION: {
    SELECT_TOPIC: 'Выберите поток для изменения инструкции:',
    CURRENT: (instruction: string) => `Текущая инструкция:\n*${instruction}*`,
    ENTER_NEW: 'Введите новую инструкцию:',
    SUCCESS: '✅ Инструкция обновлена! Формирую новый дайджест...',
    ERROR: '❌ Ошибка при обновлении инструкции',
  },

  // Управление источниками
  SOURCES_MENU: {
    TITLE: (topicName: string) => `Источники потока: ${topicName}`,
    EMPTY: 'Добавьте источники',
    BUTTONS: {
      ADD_SOURCE: '➕ Добавить источник',
      AUTO_PICK: '🧠 Подобрать автоматически',
      REMOVE_SOURCE: '🗑️ Удалить источник',
      BACK: '⬅️ Назад',
    },
  },

  // Добавление источника
  ADD_SOURCE: {
    SELECT_TOPIC: 'Выберите поток для добавления источника:',
    ENTER_URL: 'Введите названия или ссылки источников:',
    TYPES: {
      RSS: '📡 RSS Feed',
      TG: '💬 Telegram канал',
      REDDIT: '🔴 Reddit',
      SITE: '🌐 Веб-сайт',
    },
    SUCCESS: (count: number) => `✅ Источников добавлено: ${count}`,
    ERROR: '❌ Ошибка при добавлении источника',
    INVALID_URL: '❌ Некорректный URL',
    RSS_NOT_FOUND: '❌ Не удалось добавить источники',
    DETECTING: '🔍 Валидирую источники...',
    RECOMMENDATION_HINT: 'или выберите из предложенных:',
    SEARCHING: '🔍 Ищу источники...',
    DETECTED: (type: string) => `✅ Определен тип: ${type}`,
    AUTO_SUCCESS: (count: number) => `✅ Подобрано источников: ${count}`,
  },

  // Удаление источника
  REMOVE_SOURCE: {
    SELECT: 'Выберите источник для удаления:',
    CONFIRM: (sourceName: string) => `Вы уверены, что хотите удалить источник "${sourceName}"?`,
    SUCCESS: '✅ Источник удален!',
    ERROR: '❌ Ошибка при удалении источника',
    BUTTONS: {
      CONFIRM: '✅ Да, удалить',
      CANCEL: '❌ Отмена',
    },
  },

  // Удаление темы
  DELETE_TOPIC: {
    CONFIRM: (topicName: string) =>
      `Вы уверены, что хотите удалить поток "${topicName}"?\n\n⚠️ Это действие нельзя отменить. Все связанные источники и статьи также будут удалены.`,
    SUCCESS: '✅ Поток удален!',
    ERROR: '❌ Ошибка при удалении потока',
    BUTTONS: {
      CONFIRM: '🗑️ Да, удалить',
      CANCEL: '❌ Отмена',
    },
  },

  // Настройки
  SETTINGS_MENU: {
    TITLE: 'Настройки уведомлений',
    DESCRIPTION: 'Выберите поток для настройки уведомлений:',
    EMPTY: 'Сначала создайте поток для настройки уведомлений',
    BUTTONS: {
      BACK: '⬅️ Назад',
    },
  },

  // Настройки темы
  TOPIC_SETTINGS: {
    SCHEDULE: (topicName: string) => `Как вы хотите получать дайджест "${topicName}"?`,
    CURRENT_MODE: (mode: string) => `📢 Текущий режим: ${mode}`,
    SELECT_MODE: 'Выберите режим уведомлений:',
    MODES: {
      SCHEDULE: '📅 По расписанию',
      REALTIME: '🔔 По мере поступления',
      ON_DEMAND: '👆 Только по запросу',
    },
    SCHEDULE_SETTINGS: {
      TITLE: 'Настройка расписания',
      FREQUENCY: 'Выберите частоту:',
      DAILY: '📅 Ежедневно',
      WEEKLY: '📅 Еженедельно',
      DAY: 'Выберите день недели:',
      TIME_INPUT:
        'Введите время уведомлений в формате ЧЧ:ММ\n\n*Примеры:*\n• 09:00 - утром\n• 15:30 - днем\n• 20:00 - вечером\n\n⚠️ Используйте 24-часовой формат',
      DAILY_AT: 'Ежедневно в',
      WEEKLY_ON: 'Еженедельно по',
      AT: 'в',
      INVALID_TIME: '❌ Неверный формат времени. Используйте формат ЧЧ:ММ (например: 09:00, 15:30)',
      TIMEZONE_INPUT:
        'Для корректной настройки расписания укажите ваше смещение от UTC\n\n*Примеры:*\n• +3 - Москва\n• +2 - Киев\n• -5 - Нью-Йорк\n• +9 - Токио\n\n⚠️ Используйте формат: +число или -число',
      INVALID_TIMEZONE: '❌ Неверный формат таймзоны. Используйте формат +2, -3, +6 и т.д.',
      TIMEZONE_SAVED: '✅ Таймзона сохранена!',
      DAYS: {
        MONDAY: '📅 Понедельник',
        TUESDAY: '📅 Вторник',
        WEDNESDAY: '📅 Среда',
        THURSDAY: '📅 Четверг',
        FRIDAY: '📅 Пятница',
        SATURDAY: '📅 Суббота',
        SUNDAY: '📅 Воскресенье',
      },
      DAYS_SHORT: {
        MONDAY: 'понедельникам',
        TUESDAY: 'вторникам',
        WEDNESDAY: 'средам',
        THURSDAY: 'четвергам',
        FRIDAY: 'пятницам',
        SATURDAY: 'субботам',
        SUNDAY: 'воскресеньям',
      },
    },
    ACTIVATED: (mode: string, topicName: string) =>
      `${mode} режим активирован для потока "${topicName}"`,
    SUCCESS: '✅ Настройки сохранены!',
    BUTTONS: {
      BACK: '⬅️ Назад',
    },
  },

  // Главное меню настроек
  SETTINGS_HOME: {
    TITLE: 'Настройки',
    BUTTONS: {
      TOPICS: '📂 Потоки',
      PLAN: '💳 Подписка',
      INVITE: '🤝 Пригласить друга + 1 неделя Premium',
      LANGUAGE: '🌍 Язык',
      BACK: '⬅️ Назад',
    },
    PLAN_INFO:
      'Вы используете бесплатный план. Поддержите проект или откройте дополнительные возможности, оформив подписку и вы получите \n🎁 *PDF файл* с 50-ю потоками собранными вручную для отслеживания вакансий, торговых сигналов, технологических новинок и много другого.',
    PLAN_BUTTONS: {
      BUY: '💳 Купить Premium',
      EXTEND: '🔄 Продлить',
    },
    INVITE_INFO: (link: string) =>
      `Пригласите друзей и получите 1 неделю Premium бесплатно! Ваша ссылка: ${link}`,
    LANGUAGE_INFO: 'Выберите язык интерфейса:',
    LANGUAGE_CHANGED: 'Язык изменен! 🌍',
  },

  // Referral notifications
  REFERRAL: {
    NEW: (name: string) => `${name} зарегистрировался по вашей ссылке! 🎉`,
  },

  // Использование (лимиты)
  USAGE: {
    LIMIT_REACHED: (date: string) => `⚠️ Достигнут дневной лимит. Лимит будет сброшен ${date} UTC.`,
  },

  LIMITS: {
    TOPICS_LIMIT_REACHED: (max: number) => `⚠️ Достигнут лимит потоков (${max}).`,
    SOURCES_LIMIT_REACHED: (max: number) => `⚠️ Достигнут лимит источников (${max}).`,
  },

  // Общие кнопки и сообщения
  COMMON: {
    CANCEL: '❌ Отмена',
    BACK: '⬅️ Назад',
    CONFIRM: '✅ Подтвердить',
    LOADING: '⏳ Загрузка...',
    ERROR: '❌ Произошла ошибка. Попробуйте еще раз.',
    UNAUTHORIZED: '❌ Сначала зарегистрируйтесь в системе',
    NEW_REFERRAL: (name: string) => `${name} зарегистрировался по вашей ссылке! 🎉`,
  },

  // Команды
  COMMANDS: {
    START: '/start - Начать работу с ботом',
    MENU: '/menu - Открыть главное меню',
    HELP: '/help - Помощь',
  },

  // Описания команд для Telegram UI
  COMMAND_DESCRIPTIONS: {
    START: 'Начать работу с ботом',
    MENU: 'Открыть главное меню',
    HELP: 'Показать справку',
  },

  // Стартовое сообщение
  START_MESSAGE: `👋 Привет! Я BranFi — умный бот, который читает твои инфопотоки за тебя и выдаёт настраиваемый результат.

💡 Чтобы начать, просто напиши, что тебе интересно и в каком формате.

Например:
• «Все о новых стартапах в области web3»
• «Испанские новости об законодательстве по эмиграции в Испанию»
• «Трендовые репозитории на github по теме ИИ»

🛠 Напиши свой запрос — и я автоматически все настрою 😎`,

  // Помощь
  HELP_MESSAGE: `📖 Справка\n\n<b>Как пользоваться ботом:</b>\n\n1️⃣ <b>Создайте поток</b> - определите область интересов и формат результата\n
Ты можешь указать:
• 🧠 <b>Тематику или событие</b>: «Инвестиции в AI-стартапы
• 🌍 <b>Источники или географию</b>: «Только Telegram и Reddit, СНГ»
• ⚡ <b>Критерии отбора</b>: «Только если новость набирает вирусность»
• 🎨 <b>Формат подачи</b>: «Коротко и понятно», «В шуточном стиле»
  \n\n2️⃣ <b>Настройте источники</b> - RSS, Telegram каналы, Reddit, Github\n\n3️⃣ <b>Настройте уведомления</b> - выберите когда получать новости\n\n4️⃣ <b>Получайте дайджесты</b> - персонализированные подборки\n\n
  Используйте /menu для доступа ко всем функциям.`,

  // Новости
  NEWS: {
    NO_NEWS: (processedCount: number) =>
      `Поток пока пуст. Проанализировано ${processedCount} статей.`,
    NO_TOPIC: 'Поток не найден',
  },

  PROCESSING: {
    DIGEST: `⌛ Собираю дайджест ...`,
    CUSTOM_NEWS: (prompt: string) => `⌛ Собираю новости по запросу "${prompt}"`,
    DIGEST_ARTICLES_STEP: `📄 Ищу статьи в базе ...`,
    DIGEST_LANGUAGE_STEP: `🌍 Определяю язык ...`,
    DIGEST_REDDIT_STEP: `🔴 Ищу посты в Reddit ...`,
    DIGEST_EXTERNAL_STEP: (powerSearch: boolean) =>
      `🌐 Ищу статьи в других источниках ${powerSearch ? 'и Perplexity' : ''} ...`,
    DIGEST_FINAL_STEP: `🧠 Формирую результат ...`,
  },

  // Подписка
  SUBSCRIPTION: {
    TITLE: 'Premium подписка',
    SELECT_DURATION: 'Выберите длительность подписки:',
    MONTHS_LABEL: (n: number): string => (n === 1 ? 'месяц' : n === 3 ? 'месяца' : 'месяцев'),
    SELECT_CURRENCY:
      'Выберите валюту оплаты (Для оплаты не в криптовалюте, напишите @angelikabali)',
    PAYMENT_DETAILS: (amount: number, currency: string, network: string) =>
      `💳 Детали платежа\n\nСеть (!): *${network}*\nПереведите *${amount} ${currency.toUpperCase()}* на адрес ниже.\n\nПосле подтверждения Premium будет активирован автоматически. Если у вас возникли проблемы, напишите @angelikabali`,
    ACTIVATED: (date: string, days: number) =>
      `✅ Premium активирован до *${date}* (${days} дн.) 🎉\n\nПоддержите проект оформив подписку и вы получите\n🎁 *PDF файл с 50-ю потоками* собранными вручную для отслеживания вакансий, торговых сигналов, технологических новинок и много другого.`,
    EXPIRING_SOON: '⚠️ Ваша подписка Premium истечёт через 24 часа. Хотите продлить?',
    PAYWALL: '🔒 Произвольные запросы к боту, доступны только в платной версии',
  },

  // PDF файлы
  PDF: {
    CURATED_SOURCES: {
      TITLE: '📋 50 отобранных инфо потоков',
      ERROR: '❌ Ошибка при отправке PDF файла',
    },
  },
};
