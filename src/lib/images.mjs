import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const PUBLIC_DIR = path.resolve('public');
const CACHE_DIR = path.resolve('.astro/img-cache');
const RASTER_RE = /\.(png|jpe?g|webp)$/i;

const globalState = /** @type {{ __hemendraImgMeta?: Map<string, any>; __hemendraImgQueue?: Map<string, { absPath: string; width: number; format: 'avif' | 'webp'; outName: string }> }} */ (
  globalThis
);
const metaCache = (globalState.__hemendraImgMeta ??= new Map());
const queuedJobs = (globalState.__hemendraImgQueue ??= new Map());

function resolvePublicFile(src) {
  if (!src || !src.startsWith('/') || src.startsWith('//')) return null;
  const clean = decodeURIComponent(src.split(/[?#]/)[0]);
  if (!RASTER_RE.test(clean)) return null;
  const absPath = path.resolve(PUBLIC_DIR, clean.slice(1));
  if (!absPath.startsWith(PUBLIC_DIR + path.sep)) return null;
  return { absPath, clean };
}

async function getMeta(absPath) {
  let stat;
  try {
    stat = await fs.promises.stat(absPath);
  } catch {
    return null;
  }
  const key = `${absPath}:${stat.size}:${stat.mtimeMs}`;
  let promise = metaCache.get(key);
  if (!promise) {
    promise = sharp(absPath)
      .metadata()
      .then((m) => ({
        width: m.width ?? 0,
        height: m.height ?? 0,
        size: stat.size,
        mtimeMs: stat.mtimeMs,
      }))
      .catch(() => null);
    metaCache.set(key, promise);
  }
  return promise;
}

async function writeCacheFile(outName, buf) {
  const cachePath = path.join(CACHE_DIR, outName);
  const tmpPath = `${cachePath}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  await fs.promises.writeFile(tmpPath, buf);
  await fs.promises.rename(tmpPath, cachePath);
}

async function generateSourceVariants({ absPath, byWidth, parallelWidths }) {
  // Decode the source image once and share raw pixels across all missing widths/formats.
  const { data, info } = await sharp(absPath).raw().toBuffer({ resolveWithObject: true });
  const rawInput = { raw: { width: info.width, height: info.height, channels: info.channels } };

  const runWidth = async ([width, variants]) => {
    const resized = sharp(data, rawInput).resize({ width, withoutEnlargement: true });
    await Promise.all(
      variants.map(async ({ format, outName }) => {
        const buf =
          format === 'avif'
            ? await resized.clone().avif({ quality: 52, effort: 4 }).toBuffer()
            : await resized.clone().webp({ quality: 78, effort: 4 }).toBuffer();
        await writeCacheFile(outName, buf);
      }),
    );
  };

  if (parallelWidths) {
    await Promise.all([...byWidth.entries()].map(runWidth));
  } else {
    for (const entry of byWidth.entries()) await runWidth(entry);
  }
}

/**
 * Resolves intrinsic dimensions for a public image and (when `optimize` is true)
 * queues responsive AVIF/WebP variants for batch parallel generation in `flushImageJobs`.
 */
export async function preparePicture(src, { widths = [480, 800, 1280], optimize = false } = {}) {
  const resolved = resolvePublicFile(src);
  if (!resolved) {
    return { src, width: undefined, height: undefined, avifSrcset: '', webpSrcset: '' };
  }

  const { absPath, clean } = resolved;
  const meta = await getMeta(absPath);
  if (!meta || !meta.width || !meta.height) {
    return { src, width: undefined, height: undefined, avifSrcset: '', webpSrcset: '' };
  }

  if (!optimize) {
    return { src, width: meta.width, height: meta.height, avifSrcset: '', webpSrcset: '' };
  }

  const targetWidths = [...new Set(widths.map((w) => Math.min(w, meta.width)).filter((w) => w > 0))].sort(
    (a, b) => a - b,
  );
  if (!targetWidths.length) targetWidths.push(meta.width);

  const ext = path.extname(absPath).toLowerCase();
  const isWebp = ext === '.webp';
  const base = path
    .basename(absPath, path.extname(absPath))
    .replace(/[^a-z0-9_-]+/gi, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  const hash = crypto.createHash('sha1').update(`${clean}|${meta.size}|${meta.mtimeMs}|q52e4`).digest('hex').slice(0, 10);

  const avifEntries = [];
  const webpEntries = [];

  for (const w of targetWidths) {
    const avifName = `${base}-${hash}-${w}.avif`;
    avifEntries.push(`/_opt/${avifName} ${w}w`);
    if (!queuedJobs.has(avifName)) {
      queuedJobs.set(avifName, { absPath, width: w, format: 'avif', outName: avifName });
    }

    if (isWebp && w === meta.width) {
      webpEntries.push(`${clean} ${w}w`);
    } else {
      const webpName = `${base}-${hash}-${w}.webp`;
      webpEntries.push(`/_opt/${webpName} ${w}w`);
      if (!queuedJobs.has(webpName)) {
        queuedJobs.set(webpName, { absPath, width: w, format: 'webp', outName: webpName });
      }
    }
  }

  return {
    src,
    width: meta.width,
    height: meta.height,
    avifSrcset: avifEntries.join(', '),
    webpSrcset: webpEntries.join(', '),
  };
}

const PROSE_WIDTHS = [480, 800, 1280];
const PROSE_SIZES = '(max-width: 840px) 92vw, 800px';

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const item = items[idx++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

/**
 * Upgrades any standalone local raster <img> in built HTML (e.g. from Markdown),
 * generates any missing `/_opt/*` variants concurrently in one deduplicated pool,
 * and copies every referenced `/_opt/*` variant into `<distDir>/_opt/`.
 */
export async function flushImageJobs(distDir) {
  const htmlFiles = [];
  const collectHtml = async (dir) => {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    await Promise.all(
      entries.map((entry) => {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) return collectHtml(p);
        if (entry.name.endsWith('.html')) htmlFiles.push(p);
      }),
    );
  };
  await collectHtml(distDir);

  const imgTagRe = /(<picture\b[^>]*>[\s\S]*?<\/picture>)|(<img\b[^>]*\bsrc="(\/[^"]+\.(?:png|jpe?g|webp))"[^>]*>)/gi;
  const prosePicCache = new Map();
  const refs = new Set();

  await runPool(htmlFiles, 32, async (file) => {
    const html = await fs.promises.readFile(file, 'utf8');
    const hasImg = html.includes('<img');
    const hasOpt = html.includes('/_opt/');
    if (!hasImg && !hasOpt) return;

    let nextHtml = html;

    if (hasImg) {
      let changed = false;
      const matches = [...html.matchAll(imgTagRe)];
      const srcs = [];
      for (const m of matches) {
        if (m[2] && m[3]) {
          if (!prosePicCache.has(m[3])) {
            prosePicCache.set(m[3], preparePicture(m[3], { widths: PROSE_WIDTHS, optimize: true }));
          }
          srcs.push(m[3]);
        }
      }

      if (srcs.length) {
        const resolved = new Map(
          await Promise.all([...new Set(srcs)].map(async (src) => [src, await prosePicCache.get(src)])),
        );
        nextHtml = html.replace(imgTagRe, (_full, existingPicture, imgTag, src) => {
          if (existingPicture) return existingPicture;
          const pic = resolved.get(src);
          if (!pic || (!pic.avifSrcset && !pic.webpSrcset)) return imgTag;
          changed = true;
          const sources = [];
          if (pic.avifSrcset) {
            sources.push(`<source type="image/avif" srcset="${pic.avifSrcset}" sizes="${PROSE_SIZES}">`);
          }
          if (pic.webpSrcset) {
            sources.push(`<source type="image/webp" srcset="${pic.webpSrcset}" sizes="${PROSE_SIZES}">`);
          }
          return `<picture style="display:contents">${sources.join('')}${imgTag}</picture>`;
        });
      }

      if (changed) await fs.promises.writeFile(file, nextHtml);
    }

    if (hasOpt || nextHtml.includes('/_opt/')) {
      for (const m of nextHtml.matchAll(/\/_opt\/([a-z0-9._-]+)/gi)) {
        refs.add(m[1]);
      }
    }
  });

  if (!refs.size) return { copied: 0, missing: 0 };

  await fs.promises.mkdir(CACHE_DIR, { recursive: true });
  const cachedSet = new Set(await fs.promises.readdir(CACHE_DIR));

  const toEncode = [];
  for (const name of refs) {
    if (!cachedSet.has(name)) {
      const job = queuedJobs.get(name);
      if (job) toEncode.push(job);
    }
  }

  if (toEncode.length) {
    const bySource = new Map();
    for (const job of toEncode) {
      let byWidth = bySource.get(job.absPath);
      if (!byWidth) {
        byWidth = new Map();
        bySource.set(job.absPath, byWidth);
      }
      let variants = byWidth.get(job.width);
      if (!variants) {
        variants = [];
        byWidth.set(job.width, variants);
      }
      variants.push(job);
    }
    const concurrency = Math.max(2, Math.min(8, os.cpus().length));
    const parallelWidths = bySource.size < concurrency;
    const sources = [...bySource.entries()].map(([absPath, byWidth]) => ({ absPath, byWidth, parallelWidths }));
    await runPool(sources, concurrency, generateSourceVariants);
  }

  const outDir = path.join(distDir, '_opt');
  await fs.promises.mkdir(outDir, { recursive: true });

  let copied = 0;
  let missing = 0;
  await runPool([...refs], 32, async (name) => {
    const cachePath = path.join(CACHE_DIR, name);
    const destPath = path.join(outDir, name);
    try {
      await fs.promises.link(cachePath, destPath).catch((err) => {
        if (err && err.code === 'EEXIST') return;
        return fs.promises.copyFile(cachePath, destPath);
      });
      copied++;
    } catch {
      missing++;
    }
  });
  queuedJobs.clear();
  return { copied, missing };
}
