// Turns ```output fences into a labelled "Output" block.
//
// Shiki does not know a language called "output", so such fences used to fall
// back to plain text and looked exactly like code. Here they become their own
// element (see `.out` in article.css) that sits directly under the code that
// produced it, with no syntax colours and no copy button.
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default function remarkOutputBlock() {
  const walk = (node) => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      if (child.type === 'code' && child.lang === 'output') {
        const body = escapeHtml(child.value.replace(/\s+$/, ''));
        return {
          type: 'html',
          value: `<div class="out" role="group" aria-label="Output"><span class="out-label" aria-hidden="true">Output</span><pre class="out-pre" tabindex="0"><code>${body}</code></pre></div>`,
        };
      }
      walk(child);
      return child;
    });
  };
  return (tree) => walk(tree);
}
