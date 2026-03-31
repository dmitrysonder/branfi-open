import Parser from 'rss-parser';

export async function isRssFeedWorking(url: string): Promise<boolean> {
  const parser = new Parser({
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    },
  });
  try {
    const feed = await parser.parseURL(url);
    return feed.items.length > 0;
  } catch (error) {
    return false;
  }
}
