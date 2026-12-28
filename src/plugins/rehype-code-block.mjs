// Wraps fenced code blocks (<pre class="astro-code">) in `.code-wrap` with a
// language-aware header bar (`.code-head`) at build time. Plain text blocks
// (`text`, `plaintext`, or unlabeled) stay headerless with a subtle Copy button.

const ALIASES = {
  py: 'python',
  python3: 'python',
  'c++': 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  h: 'c',
  sh: 'bash',
  zsh: 'bash',
  shell: 'bash',
  shellscript: 'bash',
  console: 'bash',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  mts: 'typescript',
  yml: 'yaml',
  cs: 'csharp',
  'c#': 'csharp',
  rs: 'rust',
  md: 'markdown',
  plaintext: 'text',
  txt: 'text',
  '': 'text',
};

const LABELS = {
  python: 'Python',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  csharp: 'C#',
  apex: 'Apex',
  soql: 'SOQL',
  sql: 'SQL',
  bash: 'Bash',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  jsx: 'JSX',
  tsx: 'TSX',
  json: 'JSON',
  yaml: 'YAML',
  html: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  xml: 'XML',
  toml: 'TOML',
  rust: 'Rust',
  go: 'Go',
  ruby: 'Ruby',
  php: 'PHP',
  swift: 'Swift',
  kotlin: 'Kotlin',
  markdown: 'Markdown',
  diff: 'Diff',
};

const normalizeLang = (raw) => {
  const key = String(raw ?? '').trim().toLowerCase();
  return ALIASES[key] ?? key;
};

const labelFor = (lang) =>
  LABELS[lang] ?? (lang ? lang.charAt(0).toUpperCase() + lang.slice(1) : '');

const hasOutClass = (props = {}) => {
  const cls = Array.isArray(props.className) ? props.className.join(' ') : String(props.className ?? props.class ?? '');
  return /\bout-pre\b/.test(cls);
};

const el = (tagName, properties, children = []) => ({ type: 'element', tagName, properties, children });
const text = (value) => ({ type: 'text', value });

/** Shiki transformer that extracts `title="..."` from fence metadata into `data-title`. */
export function shikiCodeTitle() {
  return {
    name: 'code-title',
    pre(node) {
      const raw = this.options.meta?.__raw ?? '';
      const match = /\btitle=(?:"([^"]+)"|'([^']+)'|(\S+))/.exec(raw);
      const title = match?.[1] ?? match?.[2] ?? match?.[3];
      if (title) {
        node.properties ??= {};
        node.properties['data-title'] = title;
      }
    },
  };
}

export default function rehypeCodeBlock() {
  const walk = (node) => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      if (child.type === 'element' && child.tagName === 'pre' && !hasOutClass(child.properties)) {
        const props = child.properties ?? {};
        const lang = normalizeLang(props.dataLanguage ?? props['data-language']);
        const title = props.dataTitle ?? props['data-title'];
        delete props.dataTitle;
        delete props['data-title'];

        if (lang === 'text') {
          return el('div', { className: ['code-wrap', 'code-plain'], 'data-lang': 'text' }, [
            el('button', { className: ['copy', 'copy-float'], type: 'button', 'aria-label': 'Copy code' }, [text('Copy')]),
            child,
          ]);
        }

        const label = labelFor(lang);
        const copyLabel = title ? `Copy ${label} code (${String(title)})` : `Copy ${label} code`;
        const headChildren = [
          el('span', { className: ['code-lang'] }, [
            el('span', { className: ['code-dot'], 'aria-hidden': 'true' }),
            text(label),
          ]),
        ];
        if (title) {
          headChildren.push(el('span', { className: ['code-title'] }, [text(String(title))]));
        }
        headChildren.push(el('button', { className: ['copy'], type: 'button', 'aria-label': copyLabel }, [text('Copy')]));

        return el('div', { className: ['code-wrap'], 'data-lang': lang }, [
          el('div', { className: ['code-head'] }, headChildren),
          child,
        ]);
      }
      walk(child);
      return child;
    });
  };
  return (tree) => walk(tree);
}
