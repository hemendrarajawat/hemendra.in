import { preparePicture } from '../lib/images.mjs';

/**
 * Rehype plugin that adds intrinsic dimensions, lazy loading, and async decoding
 * for local raster images in Markdown. Production builds wrap these in <picture>
 * during the post-build pass so dev and build share the exact same content cache.
 */
export default function rehypeOptimizeImages() {
  return async (tree) => {
    const imgs = [];
    const walk = (node) => {
      if (!node.children) return;
      for (const child of node.children) {
        if (child.type === 'element' && child.tagName === 'img') imgs.push(child);
        else walk(child);
      }
    };
    walk(tree);

    await Promise.all(
      imgs.map(async (img) => {
        const props = (img.properties ??= {});
        const src = typeof props.src === 'string' ? props.src : '';
        if (!src) return;
        const pic = await preparePicture(src, { optimize: false });
        if (pic.width && pic.height) {
          props.width ??= pic.width;
          props.height ??= pic.height;
        }
        props.loading ??= 'lazy';
        props.decoding ??= 'async';
      }),
    );
  };
}
