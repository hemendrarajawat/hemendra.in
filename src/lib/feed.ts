import rss from '@astrojs/rss';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { render } from 'astro:content';
import type { APIContext } from 'astro';
import { getPosts, getProjects, tagsOf, catsOf, titleCase, SITE, type Post, type Project } from './content';

/* One feed, two addresses.
   The Hugo site published /index.xml, one RSS 2.0 channel holding blog posts and
   projects, full HTML in <content:encoded>, the permalink as <guid>. People already
   subscribe to that address, so it keeps working, and /rss.xml serves the same feed.
   Item links and guids are unchanged from the Hugo feed, so readers do not show
   old posts again as new. */

const ABS = SITE.url;

/* KaTeX prints each formula twice (MathML plus styled spans) and relies on CSS a
   feed reader does not have. Swap every formula for its TeX source in <code>. */
function flattenMath(html: string): string {
  const open = /<span class="katex(?:-display)?"[^>]*>/g;
  let out = '';
  let i = 0;
  for (let m = open.exec(html); m; m = open.exec(html)) {
    if (m.index < i) continue;
    let depth = 1;
    let j = m.index + m[0].length;
    const tag = /<(\/?)span\b[^>]*>/g;
    tag.lastIndex = j;
    for (let t = tag.exec(html); t && depth; t = tag.exec(html)) {
      depth += t[1] ? -1 : 1;
      j = tag.lastIndex;
    }
    const chunk = html.slice(m.index, j);
    const tex = /<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/.exec(chunk)?.[1] ?? '';
    out += html.slice(i, m.index) + (m[0].includes('katex-display') ? `<pre><code>${tex}</code></pre>` : `<code>${tex}</code>`);
    i = j;
    open.lastIndex = j;
  }
  return out + html.slice(i);
}

/* Readers resolve nothing against our domain, so root-relative links become absolute. */
const absolutize = (html: string) =>
  html.replace(/\b(src|href|poster)="\/(?!\/)/g, `$1="${ABS}/`);

const clean = (html: string) =>
  absolutize(
    flattenMath(html)
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '')
      .replace(/\s(?:data-astro-[a-z-]+|tabindex)(?:="[^"]*")?/g, '')
      .replace(/<figure class="cover">[\s\S]*?<\/figure>/g, ''),
  );

const FEED_LIMIT = 50;

let feedItemsPromise: Promise<
  Array<{
    title: string;
    description: string;
    pubDate: Date;
    link: string;
    categories: string[];
    content: string;
  }>
> | null = null;

function getFeedItems() {
  if (!import.meta.env.PROD) feedItemsPromise = null;
  return (feedItemsPromise ??= (async () => {
    let container: Awaited<ReturnType<typeof AstroContainer.create>> | null = null;
    const body = async (entry: Post | Project) => {
      if (entry.rendered?.html) return clean(entry.rendered.html);
      container ??= await AstroContainer.create();
      const { Content } = await render(entry);
      return clean(await container.renderToString(Content));
    };

    const [posts, projects] = await Promise.all([getPosts(), getProjects()]);
    const entries = [
      ...posts.map((e) => ({ e, section: 'blog' as const })),
      ...projects.map((e) => ({ e, section: 'projects' as const })),
    ]
      .flatMap(({ e, section }) => (!e.data.draft && e.data.date ? [{ e, section, date: e.data.date }] : []))
      .sort((a, b) => +b.date - +a.date)
      .slice(0, FEED_LIMIT);

    return Promise.all(
      entries.map(async ({ e, section, date }) => ({
        title: e.data.title,
        description: e.data.description,
        pubDate: date,
        link: `/${section}/${e.id}/`,
        // Categories first, then tags that are not just the same word again.
        categories: [...catsOf(e).map(titleCase), ...tagsOf(e).filter((t) => !catsOf(e).includes(t))],
        content: await body(e),
      })),
    );
  })());
}

export async function buildFeed(context: APIContext, path: '/index.xml' | '/rss.xml') {
  const items = await getFeedItems();
  const lastBuild = items.length ? new Date(Math.max(...items.map((i) => +i.pubDate))) : new Date();

  return rss({
    title: SITE.name,
    description: SITE.description,
    site: context.site!,
    stylesheet: '/rss.xsl',
    trailingSlash: true,
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    customData: [
      '<language>en-in</language>',
      `<atom:link href="${ABS}${path}" rel="self" type="application/rss+xml" />`,
      `<lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>`,
    ].join(''),
    items,
  });
}
