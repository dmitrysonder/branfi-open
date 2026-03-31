export type GitHubSearchRequest = {
  action: 'repositories' | 'users' | 'issues' | 'pulls' | 'repo-issues';
  query: string;
  limit: number;
  state?: 'open' | 'closed' | 'all';
  repoFullName?: string;
  sort?: 'stars' | 'forks' | 'help-wanted-issues' | 'updated';
  order?: 'asc' | 'desc';
};

// Reddit API Types
export interface RedditListingParams {
  after?: string;
  before?: string;
  count?: number;
  limit?: number;
  show?: 'all';
  sr_detail?: boolean;
}

export interface RedditSortParams extends RedditListingParams {
  t?: 'hour' | 'day' | 'week' | 'month' | 'year' | 'all';
}

export interface RedditHotParams extends RedditListingParams {
  g?: string; // геолокация
}

export interface RedditCommentsParams {
  article: string;
  comment?: string;
  context?: number;
  depth?: number;
  limit?: number;
  showedits?: boolean;
  showmedia?: boolean;
  showmore?: boolean;
  showtitle?: boolean;
  sort?: 'confidence' | 'top' | 'new' | 'controversial' | 'old' | 'random' | 'qa' | 'live';
  sr_detail?: boolean;
  theme?: 'default' | 'dark';
  threaded?: boolean;
  truncate?: number;
}

export interface RedditDuplicatesParams extends RedditListingParams {
  article: string;
  crossposts_only?: boolean;
  sort?: 'num_comments' | 'new';
  sr?: string;
}

export interface RedditPost {
  id: string;
  title: string;
  selftext?: string;
  url?: string;
  author: string;
  subreddit: string;
  created_utc: number;
  score: number;
  num_comments: number;
  permalink: string;
  domain?: string;
  is_self: boolean;
  thumbnail?: string;
  over_18: boolean;
}

export interface RedditComment {
  id: string;
  author: string;
  body: string;
  created_utc: number;
  score: number;
  permalink: string;
  link_id: string;
  parent_id: string;
  depth: number;
  replies?: RedditComment[];
}

export interface RedditListing<T> {
  kind: string;
  data: {
    after?: string;
    before?: string;
    dist: number;
    children: Array<{
      kind: string;
      data: T;
    }>;
  };
}

export enum ESourceName {
  GITHUB = 'GITHUB',
  REDDIT = 'REDDIT',
}
