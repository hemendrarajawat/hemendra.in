import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const PUBLIC_DIR = path.resolve('public');
const CACHE_DIR = path.resolve('.astro/img-cache');
const RASTER_RE = /\.(png|jpe?g|webp)$/i;

const globalState = /** @type {{ __hemendraImgMeta?: Map<string, any>; __hemendraImgInflight?: Map<string, Promise<void>> }} */ (
  globalThis
);
const metaCache = (globalState.__hemendraImgMeta ??= new Map());
const inflight = (globalState.__hemendraImgInflight ??= new Map());

function resolvePublicFile(src) {
  if (!src || !src.startsWith('/') || src.startsWith('//')) return null;
  const clean = decodeURIComponent(src.split(/[?#]/)[0]);
  if (!RASTER_RE.test(clean)) return null;
  const absPath = path.resolve(PUBLIC_DIR, clean.slice(1));
  if (!absPath.startsWith(PUBLIC_DIR + path.sep)) return null;
  if (!fs.existsSync(absPath)) return null;
  return { absPath, clean };
}

async function getMeta(absPath) {
  const stat = fs.statSync(absPath);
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
      }));
    metaCache.set(key, promise);
  }
  return promise;
}

function ensureCachedVariant(absPath, width, format, outName) {
  const cachePath = path.join(CACHE_DIR, outName);
  if (fs.existsSync(cachePath)) return Promise.resolve();
  let p = inflight.get(outName);
  if (!p) {
    p = (async () => {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      if (fs.existsSync(cachePath)) return;
      const pipeline = sharp(absPath).resize({ width, withoutEnlargement: true });
      const buf =
        format === 'avif'
          ? await pipeline.avif({ quality: 55, effort: 6 }).toBuffer()
          : await pipeline.webp({ quality: 78, effort: 5 }).toBuffer();
      const tmpPath = `${cachePath}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
      fs.writeFileSync(tmpPath, buf);
      fs.renameSync(tmpPath, cachePath);
    })().finally(() => {
      inflight.delete(outName);
    });
    inflight.set(outName, p);
  }
  return p;
}

/**
 * Resolves intrinsic dimensions for a public image and (when `optimize` is true)
 * generates cached responsive AVIF/WebP variants ready to copy into `dist/_opt/`.
 */
export async function preparePicture(src, { widths = [480, 800, 1280], optimize = false } = {}) {
  const resolved = resolvePublicFile(src);
  if (!resolved) {
    return { src, width: undefined, height: undefined, avifSrcset: '', webpSrcset: '' };
  }

  const { absPath, clean } = resolved;
  const meta = await getMeta(absPath);
  if (!meta.width || !meta.height) {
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
  const hash = crypto.createHash('sha1').update(`${clean}|${meta.size}|${meta.mtimeMs}`).digest('hex').slice(0, 10);

  const avifEntries = [];
  const webpEntries = [];
  const tasks = [];

  for (const w of targetWidths) {
    const avifName = `${base}-${hash}-${w}.avif`;
    avifEntries.push(`/_opt/${avifName} ${w}w`);
    tasks.push(ensureCachedVariant(absPath, w, 'avif', avifName));

    if (isWebp && w === meta.width) {
      webpEntries.push(`${clean} ${w}w`);
    } else {
      const webpName = `${base}-${hash}-${w}.webp`;
      webpEntries.push(`/_opt/${webpName} ${w}w`);
      tasks.push(ensureCachedVariant(absPath, w, 'webp', webpName));
    }
  }

  await Promise.all(tasks);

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

/**
 * Upgrades any standalone local raster <img> in built HTML (e.g. from Markdown)
 * into a <picture> with responsive AVIF/WebP sources, then copies every referenced
 * `/_opt/*` variant from `.astro/img-cache/` into `<distDir>/_opt/`.
 */
export async function flushImageJobs(distDir) {
  const htmlFiles = [];
  const collectHtml = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) collectHtml(p);
      else if (entry.name.endsWith('.html')) htmlFiles.push(p);
    }
  };
  collectHtml(distDir);

  const refs = new Set();
  const imgTagRe = /(<picture\b[^>]*>[\s\S]*?<\/picture>)|(<img\b[^>]*\bsrc="(\/[^"]+\.(?:png|jpe?g|webp))"[^>]*>)/gi;

  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    let nextHtml = html;

    if (html.includes('<img')) {
      let changed = false;
      const matches = [...html.matchAll(imgTagRe)];
      const upgrades = new Map();

      for (const m of matches) {
        if (m[2] && m[3] && !upgrades.has(m[3])) {
          upgrades.set(m[3], preparePicture(m[3], { widths: PROSE_WIDTHS, optimize: true }));
        }
      }

      if (upgrades.size) {
        const resolved = new Map(
          await Promise.all([...upgrades.entries()].map(async ([src, p]) => [src, await p])),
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

      if (changed) fs.writeFileSync(file, nextHtml);
    }

    if (nextHtml.includes('/_opt/')) {
      for (const m of nextHtml.matchAll(/\/_opt\/([a-z0-9._-]+)/gi)) {
        refs.add(m[1]);
      }
    }
  }

  if (!refs.size) return { copied: 0, missing: 0 };
  const outDir = path.join(distDir, '_opt');
  fs.mkdirSync(outDir, { recursive: true });

  let copied = 0;
  let missing = 0;
  await Promise.all(
    [...refs].map(async (name) => {
      const cachePath = path.join(CACHE_DIR, name);
      if (fs.existsSync(cachePath)) {
        await fs.promises.copyFile(cachePath, path.join(outDir, name));
        copied++;
      } else {
        missing++;
      }
    }),
  );
  return { copied, missing };
}
