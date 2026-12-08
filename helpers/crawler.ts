import type { APIRequestContext } from '@playwright/test';

export type CrawlResult = {
  checked: Map<string, number>; // same-site URL -> HTTP status
  broken: { url: string; status: number; foundOn: string[] }[];
  external: Set<string>; // links to other sites (listed, not requested)
};

const MAX_URLS = 300;

// Pulls every href and src value out of an HTML page
function extractLinks(html: string): string[] {
  const links: string[] = [];
  const pattern = /\b(?:href|src)\s*=\s*["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) links.push(match[1]);
  return links;
}

/**
 * Crawls the site from the start paths, following every same-site link and
 * asset (pages, CSS, JS, icons). Each same-site URL is requested once; any
 * response of 400 or above is reported with the pages that link to it.
 * Links to other sites are recorded but not requested, so the crawl never
 * depends on the outside world.
 */
export async function crawl(request: APIRequestContext, baseURL: string, startPaths: string[]): Promise<CrawlResult> {
  const origin = new URL(baseURL).origin;
  const queue = startPaths.map((p) => new URL(p, origin).href);
  const foundOn = new Map<string, Set<string>>(queue.map((u) => [u, new Set(['(start)'])]));
  const checked = new Map<string, number>();
  const external = new Set<string>();

  while (queue.length && checked.size < MAX_URLS) {
    const url = queue.shift()!;
    if (checked.has(url)) continue;

    const response = await request.get(url, { failOnStatusCode: false });
    checked.set(url, response.status());

    const isHtml = (response.headers()['content-type'] ?? '').includes('text/html');
    if (!response.ok() || !isHtml) continue;

    for (const raw of extractLinks(await response.text())) {
      if (/^(mailto:|tel:|javascript:|data:|#)/i.test(raw)) continue;

      const target = new URL(raw, url);
      target.hash = ''; // #section links point at the same page
      const href = target.href;

      if (target.origin !== origin) {
        external.add(href);
        continue;
      }
      if (!foundOn.has(href)) foundOn.set(href, new Set());
      foundOn.get(href)!.add(new URL(url).pathname);
      if (!checked.has(href)) queue.push(href);
    }
  }

  const broken = [...checked]
    .filter(([, status]) => status >= 400)
    .map(([url, status]) => ({ url: new URL(url).pathname, status, foundOn: [...(foundOn.get(url) ?? [])] }));

  return { checked, broken, external };
}

export function formatCrawl({ checked, broken, external }: CrawlResult): string {
  const lines = [...checked].map(([url, status]) => `${status}  ${new URL(url).pathname}`).sort();
  return [
    `Checked ${checked.size} same-site URLs, ${broken.length} broken.`,
    ...lines,
    '',
    `External links (not requested): ${[...external].join(', ') || 'none'}`,
  ].join('\n');
}
