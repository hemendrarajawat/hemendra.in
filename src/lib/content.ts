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

export const tagsOf = (e: { data: { tags: string[] } }) => uniq(e.data.tags.map(slugify));
export const catsOf = (e: { data: { categories: string[] } }) => uniq(e.data.categories.map(slugify));

export const readingMinutes = (body = '') =>
  Math.max(1, Math.round(body.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length / 220));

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
