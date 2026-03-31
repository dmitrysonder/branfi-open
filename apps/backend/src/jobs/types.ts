export enum EQueueNames {
  TG = 'tg',
  AI = 'ai',
  PARSING = 'parsing',
  DIGEST = 'digest',
  PROCESSING = 'processing',
  CUSTOM_NEWS = 'customNews',
  SEND_DIGEST_QUEUE = 'sendDigestQueue',
  GET_SOURCES = 'getSources',
}

export enum EJobNames {
  SEND_MESSAGE = 'sendMessage',
  GENERATE_RESPONSE = 'generateResponse',
  PARSE_SOURCE = 'parseSource',
  ANALYZE_ARTICLE = 'analyzeArticle',
  SEND_DIGEST = 'sendDigest',
  GET_CUSTOM_NEWS = 'getCustomNews',
  DIGEST_TOPIC = 'digestTopic',
  PROCESS_USER_MESSAGE = 'processUserMessage',
  GET_SOURCES = 'getSources',
}
