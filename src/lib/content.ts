import { getCollection, type CollectionEntry } from 'astro:content';
import siteData from '../data/site.json';

export type Post = CollectionEntry<'blog'>;
export type Project = CollectionEntry<'projects'>;
export type Role = CollectionEntry<'experience'>;

export const PAGE_SIZE = 24;

const visible = ({ data }: { data: { draft?: boolean } }) => import.meta.env.DEV || !data.draft;

const dateMs = (d: Date | undefined) => (d ? +d : Date.now());

let postsCache: Promise<Post[]> | null = null;
let projectsCache: Promise<Project[]> | null = null;
let rolesCache: Promise<Array<Role & { startIdx: number; endIdx: number; months: number; current: boolean }>> | null = null;
let blogTaxCache: Promise<{
  cats: Array<{ key: string; href: string; label: string; count: number }>;
  postsByCategory: Map<string, Post[]>;
  tags: string[];
}> | null = null;
let tagIndexCache: Promise<{
  postsByTag: Map<string, Post[]>;
  projectsByTag: Map<string, Project[]>;
  counts: Array<[string, number]>;
}> | null = null;

export const getPosts = () => {
  if (!import.meta.env.PROD) postsCache = null;
  return (postsCache ??= getCollection('blog', visible).then((list) =>
    list.sort((a, b) => dateMs(b.data.date) - dateMs(a.data.date)),
  ));
};

export const getProjects = () => {
  if (!import.meta.env.PROD) projectsCache = null;
  return (projectsCache ??= getCollection('projects', visible).then((list) =>
    list.sort((a, b) => dateMs(b.data.date) - dateMs(a.data.date)),
  ));
};

const ym = (s: string) => {
  const [y, m] = s.split('-').map(Number);
  return y * 12 + (m - 1);
};
const nowYm = () => {
  const d = new Date();
  return d.getFullYear() * 12 + d.getMonth();
};

export const getRoles = () => {
  if (!import.meta.env.PROD) rolesCache = null;
  return (rolesCache ??= getCollection('experience').then((roles) =>
    roles
      .map((r) => {
        const s = ym(r.data.start);
        const e = r.data.end ? ym(r.data.end) : nowYm();
        return { ...r, startIdx: s, endIdx: e, months: e - s + 1, current: !r.data.end };
      })
      .sort((a, b) => b.startIdx - a.startIdx),
  ));
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (s: string) => `${MONTHS[Number(s.split('-')[1]) - 1]} ${s.split('-')[0]}`;

export const spanLabel = (r: { data: { start: string; end?: string } }) =>
  `${monthLabel(r.data.start)} – ${r.data.end ? monthLabel(r.data.end) : 'Present'}`;

export const durationLabel = (months: number) => {
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} yr${y > 1 ? 's' : ''}` : '', m ? `${m} mo${m > 1 ? 's' : ''}` : ''].filter(Boolean).join(' ');
};

const slugify = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const titleCase = (s: string) =>
  s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bGenai\b/g, 'GenAI').replace(/\bAi\b/g, 'AI');

export const uniq = <T>(a: T[]) => [...new Set(a)];

const tagsMemo = new WeakMap<object, string[]>();
const catsMemo = new WeakMap<object, string[]>();
const readingMemo = new WeakMap<object, number>();

export const tagsOf = (e: { data: { tags: string[] } }) => {
  let cached = tagsMemo.get(e);
  if (!cached) {
    cached = uniq(e.data.tags.map(slugify));
    tagsMemo.set(e, cached);
  }
  return cached;
};

export const catsOf = (e: { data: { categories: string[] } }) => {
  let cached = catsMemo.get(e);
  if (!cached) {
    cached = uniq(e.data.categories.map(slugify));
    catsMemo.set(e, cached);
  }
  return cached;
};

const countWords = (body = '') => {
  const stripped = body.replace(/```[\s\S]*?```/g, ' ');
  let words = 0;
  let inWord = false;
  for (let i = 0; i < stripped.length; i++) {
    const c = stripped.charCodeAt(i);
    const ws = c === 32 || c === 9 || c === 10 || c === 13;
    if (ws) inWord = false;
    else if (!inWord) {
      inWord = true;
      words++;
    }
  }
  return Math.max(1, Math.round(words / 220));
};

export const readingMinutes = (body = '') => countWords(body);

export const readingMinutesOf = (e: { body?: string }) => {
  let cached = readingMemo.get(e);
  if (cached === undefined) {
    cached = countWords(e.body);
    readingMemo.set(e, cached);
  }
  return cached;
};

/** Pre-indexed blog categories and tags in a single O(N) pass. */
export const getBlogTaxonomy = () => {
  if (!import.meta.env.PROD) blogTaxCache = null;
  return (blogTaxCache ??= getPosts().then((posts) => {
    const postsByCategory = new Map<string, Post[]>();
    const tagSet = new Set<string>();
    for (const post of posts) {
      for (const c of catsOf(post)) {
        let list = postsByCategory.get(c);
        if (!list) {
          list = [];
          postsByCategory.set(c, list);
        }
        list.push(post);
      }
      for (const t of tagsOf(post)) tagSet.add(t);
    }
    const cats = [...postsByCategory.entries()].map(([key, list]) => ({
      key,
      href: `/categories/${key}/`,
      label: titleCase(key),
      count: list.length,
    }));
    return { cats, postsByCategory, tags: [...tagSet] };
  }));
};

/** Pre-indexed posts and projects grouped by tag in a single O(N) pass. */
export const getTagIndex = () => {
  if (!import.meta.env.PROD) tagIndexCache = null;
  return (tagIndexCache ??= Promise.all([getPosts(), getProjects()]).then(([posts, projects]) => {
    const postsByTag = new Map<string, Post[]>();
    const projectsByTag = new Map<string, Project[]>();
    const countMap = new Map<string, number>();

    for (const post of posts) {
      for (const t of tagsOf(post)) {
        let list = postsByTag.get(t);
        if (!list) {
          list = [];
          postsByTag.set(t, list);
        }
        list.push(post);
        countMap.set(t, (countMap.get(t) ?? 0) + 1);
      }
    }
    for (const project of projects) {
      for (const t of tagsOf(project)) {
        let list = projectsByTag.get(t);
        if (!list) {
          list = [];
          projectsByTag.set(t, list);
        }
        list.push(project);
        countMap.set(t, (countMap.get(t) ?? 0) + 1);
      }
    }
    const counts = [...countMap.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return { postsByTag, projectsByTag, counts };
  }));
};

export const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const fmtShort = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const SITE = siteData;

export const SOCIALS = (
  [
    { key: 'linkedin', label: 'LinkedIn', icon: 'linkedin' },
    { key: 'github', label: 'GitHub', icon: 'github' },
    { key: 'kaggle', label: 'Kaggle', icon: 'kaggle' },
    { key: 'youtube', label: 'YouTube', icon: 'youtube' },
    { key: 'x', label: 'X', icon: 'x' },
    { key: 'instagram', label: 'Instagram', icon: 'instagram' },
  ] as const
)
  .map((s) => ({ ...s, href: SITE.social[s.key as keyof typeof SITE.social] }))
  .filter((s) => s.href);
