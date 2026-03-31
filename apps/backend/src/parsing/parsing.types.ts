import { User } from '@prisma/client';

export interface ParseSourceOptions {
  url: string;
  since?: string;
}

export interface SendDigestOptions {
  prompt: string;
  user: User;
  topicName: string;
}

export interface ParsedArticle {
  title: string;
  url: string;
  content: string;
  metadata?: Record<string, any>;
  timestamp: Date;
}
