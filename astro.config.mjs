import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import remarkOutputBlock from './src/plugins/remark-output-block.mjs';
import rehypeCodeBlock, { shikiCodeTitle } from './src/plugins/rehype-code-block.mjs';
import rehypeTableWrap from './src/plugins/rehype-table-wrap.mjs';
import rehypeOptimizeImages from './src/plugins/rehype-optimize-images.mjs';
import rehypeExternalLinks from './src/plugins/rehype-external-links.mjs';
import { flushImageJobs } from './src/lib/images.mjs';

const isDevMode = process.env.NODE_ENV !== 'production';

const devIntegrations = isDevMode
  ? [
      (await import('@astrojs/react')).default(),
      (await import('@keystatic/astro')).default(),
    ]
  : [];

const adapter = isDevMode
  ? (await import('@astrojs/node')).default({ mode: 'middleware' })
  : undefined;

/** Strips legacy .woff and .ttf font fallbacks from KaTeX CSS so only .woff2 is emitted. */
function katexWoff2Only() {
  return {
    name: 'katex-woff2-only',
    generateBundle(_options, bundle) {
      for (const [key, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && /KaTeX_.*\.(woff|ttf)$/i.test(key)) {
          delete bundle[key];
        } else if (item.type === 'asset' && /katex\.min\..*\.css$/i.test(key)) {
          const src = typeof item.source === 'string' ? item.source : Buffer.from(item.source).toString('utf8');
          item.source = src.replace(
            /,url\([^)]+\.woff\)\s*format\("woff"\),url\([^)]+\.ttf\)\s*format\("truetype"\)/g,
            '',
          );
        }
      }
    },
  };
}

/** Emits queued responsive AVIF/WebP image variants into dist/_opt after build. */
function optimizeImagesIntegration() {
  return {
    name: 'optimize-images',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const { copied, missing } = await flushImageJobs(fileURLToPath(dir));
        logger.info(`Optimized images: ${copied} copied to _opt${missing ? `, ${missing} missing` : ''}`);
      },
    },
  };
}

export default defineConfig({
  devToolbar: { enabled: false },
  site: 'https://hemendra.in',
  // 'ignore' in dev so Keystatic's API calls (no trailing slash) are served;
  // production build uses format:'directory' which already produces /path/index.html
  trailingSlash: isDevMode ? 'ignore' : 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  // node adapter enables prerender:false routes (Keystatic API) in dev;
  // production build stays static because Keystatic is excluded in prod.
  adapter,
  integrations: [
    sitemap({ filter: (p) => !p.includes('/search/') }),
    optimizeImagesIntegration(),
    ...devIntegrations,
  ],
  vite: {
    plugins: [katexWoff2Only()],
  },
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath, remarkOutputBlock],
      rehypePlugins: [
        rehypeKatex,
        rehypeCodeBlock,
        rehypeTableWrap,
        rehypeOptimizeImages,
        rehypeExternalLinks,
      ],
    }),
    shikiConfig: {
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-default' },
      defaultColor: false,
      wrap: false,
      transformers: [shikiCodeTitle()],
    },
  },
});
