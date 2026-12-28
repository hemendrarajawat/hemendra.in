const EXTERNAL_RE = /^https?:\/\//i;
const SAME_SITE_RE = /^https?:\/\/hemendra\.in(?:[/?#]|$)/i;

/**
 * Rehype plugin that opens external HTTP(S) links in Markdown content in a new
 * tab (`target="_blank"`) with `rel="noopener noreferrer"`, leaving internal
 * paths, anchors, and `mailto:` links untouched.
 */
export default function rehypeExternalLinks() {
  const walk = (node) => {
    if (!node.children) return;
    for (const child of node.children) {
      if (child.type === 'element' && child.tagName === 'a') {
        const props = (child.properties ??= {});
        const href = typeof props.href === 'string' ? props.href.trim() : '';
        if (EXTERNAL_RE.test(href) && !SAME_SITE_RE.test(href)) {
          props.target = '_blank';
          const existing = Array.isArray(props.rel)
            ? props.rel
            : typeof props.rel === 'string'
              ? props.rel.split(/\s+/).filter(Boolean)
              : [];
          props.rel = [...new Set([...existing, 'noopener', 'noreferrer'])];
        }
      }
      walk(child);
    }
  };
  return (tree) => walk(tree);
}
