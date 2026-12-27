import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const idFromFile = ({ entry, data }: { entry: string; data: Record<string, unknown> }) =>
  (data.slug as string | undefined) ?? entry.replace(/\.(md|mdx|mdoc)$/, '').replace(/^\d+-/, '');

const list = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]));

const article = z.object({
  title: z.string(),
  slug: z.string().optional(), // read by idFromFile to keep legacy URLs
  description: z.string().default(''),
  date: z.coerce.date().optional(),
  lastmod: z.coerce.date().optional(),
  draft: z.boolean().default(false),
  tags: list,
  categories: list,
  cover: z
    .union([z.string(), z.object({ image: z.string().optional() })])
    .optional()
    .transform((v) => {
      if (!v) return undefined;
      const image = typeof v === 'string' ? v : v.image;
      return image ? { image } : undefined;
    }),
  links: z.array(z.object({ label: z.string(), href: z.string() })).default([]),
  stack: z.array(z.string()).default([]),
  accent: z.union([z.enum(['butter', 'peach', 'sage', 'sky', 'lilac', 'blush']), z.literal('')]).optional().transform(v => v || undefined),
  status: z.string().optional(),
  kind: z.string().optional(),
});

export const collections = {
  blog: defineCollection({
    loader: glob({ pattern: '*.md', base: './src/content/blog', generateId: idFromFile }),
    schema: article,
  }),
  projects: defineCollection({
    loader: glob({ pattern: '*.md', base: './src/content/projects', generateId: idFromFile }),
    schema: article,
  }),
  experience: defineCollection({
    loader: glob({ pattern: '*.md', base: './src/content/experience', generateId: idFromFile }),
    schema: z.object({
      title: z.string(),
      company: z.string(),
      logo: z.string().optional(), // square tile under /public/logos
      place: z.string().optional(),
      employment: z.string(),
      highlights: z.array(z.string()).default([]),
      start: z.string(), // YYYY-MM
      end: z.string().optional(), // YYYY-MM, omitted = present
      summary: z.string().optional(),
    }),
  }),
  pages: defineCollection({
    loader: glob({ pattern: '*.md', base: './src/content/pages', generateId: idFromFile }),
    schema: z.object({
      title: z.string(),
      description: z.string().default(''),
      date: z.coerce.date().optional(),
      lastmod: z.coerce.date().optional(),
    }),
  }),
};
