// Wraps every <table> in a scroll container, so wide tables scroll sideways
// while narrow ones still fill the column.
export default function rehypeTableWrap() {
  const walk = (node) => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      walk(child);
      if (child.type === 'element' && child.tagName === 'table') {
        return { type: 'element', tagName: 'div', properties: { className: ['table-wrap'], tabIndex: 0, role: 'region', 'aria-label': 'Table, scrolls sideways if it does not fit' }, children: [child] };
      }
      return child;
    });
  };
  return (tree) => walk(tree);
}
