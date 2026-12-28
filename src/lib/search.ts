import { getPosts, getProjects, getRoles, tagsOf, spanLabel } from './content';

export const SEARCH_CHUNK_SIZE = 25;

export type SearchMetaDoc = {
  title: string;
  url: string;
  kind: string;
  description: string;
  tags: string[];
};

type SearchBundle = {
  meta: SearchMetaDoc[];
  shards: Map<string, Record<string, [number, number][]>>;
  chunks: Map<number, Record<number, string>>;
};

export const plainText = (md = '') =>
  md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`$\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 6000);

export const tokenize = (s: string) => s.toLowerCase().match(/[a-z0-9+#.]+/g) ?? [];

export const shardFor = (tok: string) => {
  const a = /^[a-z0-9]$/.test(tok[0] ?? '') ? tok[0] : '_';
  if (tok.length < 2) return a;
  const b = /^[a-z0-9]$/.test(tok[1] ?? '') ? tok[1] : '_';
  return a + b;
};

let bundlePromise: Promise<SearchBundle> | null = null;

export function getSearchBundle(): Promise<SearchBundle> {
  if (!import.meta.env.PROD) bundlePromise = null;
  return (bundlePromise ??= (async () => {
    const [posts, projects, roles] = await Promise.all([getPosts(), getProjects(), getRoles()]);
    const rawDocs = [
      ...posts.map((p) => ({
        title: p.data.title,
        url: `/blog/${p.id}/`,
        kind: 'Blog',
        description: p.data.description,
        tags: tagsOf(p),
        text: plainText(p.body),
      })),
      ...projects.map((p) => ({
        title: p.data.title,
        url: `/projects/${p.id}/`,
        kind: 'Project',
        description: p.data.description,
        tags: tagsOf(p),
        text: plainText(p.body),
      })),
      ...roles.map((r) => ({
        title: `${r.data.title} — ${r.data.company}`,
        url: `/experience/${r.id}/`,
        kind: 'Role',
        description: spanLabel(r),
        tags: [] as string[],
        text: '',
      })),
    ];

    const meta: SearchMetaDoc[] = [];
    const shards = new Map<string, Record<string, [number, number][]>>();
    const chunks = new Map<number, Record<number, string>>();

    for (let docId = 0; docId < rawDocs.length; docId++) {
      const { title, url, kind, description, tags, text } = rawDocs[docId];
      meta.push({ title, url, kind, description, tags });

      if (text) {
        const chunkId = Math.floor(docId / SEARCH_CHUNK_SIZE);
        let chunk = chunks.get(chunkId);
        if (!chunk) {
          chunk = {};
          chunks.set(chunkId, chunk);
        }
        chunk[docId] = text;

        const counts = new Map<string, number>();
        for (const tok of tokenize(text)) {
          counts.set(tok, (counts.get(tok) ?? 0) + 1);
        }
        for (const [tok, count] of counts) {
          const sKey = shardFor(tok);
          let shard = shards.get(sKey);
          if (!shard) {
            shard = Object.create(null) as Record<string, [number, number][]>;
            shards.set(sKey, shard);
          }
          (shard[tok] ??= []).push([docId, count]);
        }
      }
    }

    return { meta, shards, chunks };
  })());
}
