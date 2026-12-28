/* Client behaviour: theme, command palette, search, reading aids. No framework. */

type MetaDoc = { title: string; url: string; kind: string; description: string; tags: string[] };
type IndexedDoc = MetaDoc & { id: number; _t: string; _d: string; _g: string };
type Hit = { doc: IndexedDoc; score: number };
type Shard = Record<string, [number, number][]>;

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/* ── Live status announcer for copy / UI feedback ── */
let liveRegion: HTMLElement | null = null;
const announce = (msg: string) => {
  if (!liveRegion) {
    liveRegion = document.createElement('div');
    liveRegion.className = 'sr-only';
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.setAttribute('aria-atomic', 'true');
    document.body.appendChild(liveRegion);
  }
  liveRegion.textContent = '';
  requestAnimationFrame(() => { if (liveRegion) liveRegion.textContent = msg; });
};

/* ── Theme ── */
const root = document.documentElement;
const themeBtn = $('#theme-toggle');
const syncThemeLabel = () => {
  if (!themeBtn) return;
  const dark = root.dataset.theme === 'dark';
  themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
};
syncThemeLabel();
themeBtn?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.classList.add('theme-switching');
  root.dataset.theme = next;
  syncThemeLabel();
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  try { localStorage.setItem('pref-theme', next); } catch { /* storage blocked: theme still applies for this visit */ }
});

/* ── Search index (lazy, sharded, cached) ── */
const CHUNK_SIZE = 25;
let metaPromise: Promise<IndexedDoc[]> | null = null;
const shardCache = new Map<string, Promise<Shard>>();
const chunkCache = new Map<number, Promise<Record<string, string>>>();

const fetchJson = <T>(url: string) =>
  fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<T>; });

const loadIndex = () =>
  (metaPromise ??= fetchJson<MetaDoc[]>('/search.json')
    .then((docs) => docs.map((d, id) => ({
      ...d,
      id,
      _t: d.title.toLowerCase(),
      _d: d.description.toLowerCase(),
      _g: d.tags.join(' ').toLowerCase(),
    })))
    .catch((e) => { metaPromise = null; throw e; }));

const loadShard = (key: string) => {
  let p = shardCache.get(key);
  if (!p) {
    p = fetchJson<Shard>(`/search/idx/${key}.json`).catch(() => ({}));
    shardCache.set(key, p);
  }
  return p;
};

const loadChunk = (docId: number) => {
  const cid = Math.floor(docId / CHUNK_SIZE);
  let p = chunkCache.get(cid);
  if (!p) {
    p = fetchJson<Record<string, string>>(`/search/docs/${cid}.json`).catch(() => ({}));
    chunkCache.set(cid, p);
  }
  return p;
};

const tokens = (q: string): string[] => q.toLowerCase().match(/[a-z0-9+#.]+/g) ?? [];
const shardFor = (t: string) => {
  const a = /^[a-z0-9]$/.test(t[0] ?? '') ? t[0] : '_';
  if (t.length < 2) return a;
  const b = /^[a-z0-9]$/.test(t[1] ?? '') ? t[1] : '_';
  return a + b;
};

async function search(q: string): Promise<Hit[]> {
  const ts = tokens(q);
  if (!ts.length) return [];
  let docs: IndexedDoc[];
  try {
    docs = await loadIndex();
  } catch {
    return [];
  }

  // Only fetch body index shards for tokens >= 2 chars (1-char queries match title/tags/description).
  const shardKeys = [...new Set(ts.filter((t) => t.length >= 2).map(shardFor))];
  const loadedShards = shardKeys.length ? await Promise.all(shardKeys.map(loadShard)) : [];
  const shardByKey = new Map(shardKeys.map((k, i) => [k, loadedShards[i]]));

  // Build per-token body posting scores in O(matching words)
  const bodyMaps = ts.map((t) => {
    const map = new Map<number, number>();
    if (t.length < 2) return map;
    const shard = shardByKey.get(shardFor(t)) ?? {};
    for (const [word, postings] of Object.entries(shard)) {
      if (word.includes(t)) {
        for (const [docId, count] of postings) {
          map.set(docId, (map.get(docId) ?? 0) + count);
        }
      }
    }
    return map;
  });

  const hits: Hit[] = [];
  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    let score = 0;
    let ok = true;
    for (let j = 0; j < ts.length; j++) {
      const t = ts[j];
      let s = 0;
      if (doc._t.includes(t)) s += doc._t.startsWith(t) ? 12 : 8;
      if (doc._g.includes(t)) s += 5;
      if (doc._d.includes(t)) s += 3;
      const bodyHits = bodyMaps[j].get(doc.id) ?? 0;
      if (bodyHits > 0) s += 1 + Math.min(4, bodyHits) * 0.25;
      if (!s) { ok = false; break; }
      score += s;
    }
    if (ok) hits.push({ doc, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 12);
}

const mark = (s: string, ts: string[]) => {
  if (!ts.length) return esc(s);
  const re = new RegExp(`(${ts.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return s.split(re).map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part))).join('');
};
const snippet = (doc: IndexedDoc, text: string, ts: string[]) => {
  if (!text || doc._d.includes(ts[0])) return doc.description;
  const lower = text.toLowerCase();
  const i = ts.map((t) => lower.indexOf(t)).filter((n) => n >= 0).sort((a, b) => a - b)[0];
  if (i === undefined) return doc.description;
  const s = Math.max(0, i - 60);
  return (s ? '…' : '') + text.slice(s, s + 170).trim() + '…';
};

/* ── Search page ── */
const page = $('[data-search-page]');
if (page) {
  const input = $<HTMLInputElement>('input', page)!;
  const out = $('#search-results')!;
  const status = $('#search-status');
  let searchSeq = 0;
  let timer = 0;
  const run = async () => {
    const seq = ++searchSeq;
    const q = input.value.trim();
    history.replaceState(null, '', q ? `?q=${encodeURIComponent(q)}` : location.pathname);
    if (!q) {
      out.innerHTML = '';
      if (status) status.textContent = '';
      return;
    }
    const ts = tokens(q);
    const hits = await search(q);
    if (seq !== searchSeq) return;
    if (!hits.length) {
      out.innerHTML = `<li class="empty-note">Nothing found for “${esc(q)}”. Browse the <a href="/tags/">tags</a> instead.</li>`;
      if (status) status.textContent = `No results found for ${q}.`;
      return;
    }
    const chunks = await Promise.all(
      hits.map(({ doc }) => (doc._d.includes(ts[0]) ? Promise.resolve({} as Record<string, string>) : loadChunk(doc.id))),
    );
    if (seq !== searchSeq) return;
    out.innerHTML = hits
      .map(({ doc }, idx) => `<li><a href="${doc.url}"><h3><span class="kind">${esc(doc.kind)}</span>${mark(doc.title, ts)}</h3><p>${mark(snippet(doc, chunks[idx][String(doc.id)] ?? '', ts), ts)}</p></a></li>`)
      .join('');
    if (status) status.textContent = `${hits.length} result${hits.length === 1 ? '' : 's'} for ${q}.`;
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    if (!input.value.trim()) run();
    else timer = window.setTimeout(run, 60);
  });
  const q0 = new URLSearchParams(location.search).get('q');
  if (q0) { input.value = q0; run(); }
  input.focus();
}

/* ── Command palette ── */
const dlg = $<HTMLDialogElement>('#palette');
if (dlg) {
  const input = $<HTMLInputElement>('#palette-input', dlg)!;
  const list = $('#palette-list', dlg)!;
  type Item = { label: string; href?: string; hint: string; run?: () => void; _l?: string };
  const actions: Item[] = [
    ...(JSON.parse(dlg.dataset.actions ?? '[]') as Item[]),
    { label: 'Toggle light / dark', hint: 'Action', run: () => $('#theme-toggle')?.click() },
  ].map((a) => ({ ...a, _l: a.label.toLowerCase() }));
  let items: Item[] = [];
  let sel = 0;
  let palSeq = 0;
  let palTimer = 0;

  const render = (scrollSel = false) => {
    list.innerHTML = items.length
      ? items.map((it, i) => `<li role="option" id="opt-${i}" aria-selected="${i === sel}"><a ${it.href ? `href="${it.href}"` : 'href="#"'} data-i="${i}" tabindex="-1">${it.label} <small>${it.hint}</small></a></li>`).join('')
      : '<li class="empty" role="presentation">No matches</li>';
    input.setAttribute('aria-expanded', String(items.length > 0));
    if (items.length) input.setAttribute('aria-activedescendant', `opt-${sel}`);
    else input.removeAttribute('aria-activedescendant');
    if (scrollSel) $(`#opt-${sel}`, list)?.scrollIntoView({ block: 'nearest' });
  };
  const update = async () => {
    const seq = ++palSeq;
    const q = input.value.trim();
    if (!q) items = actions;
    else {
      const ts = tokens(q);
      const hits = await search(q);
      if (seq !== palSeq) return;
      const ql = q.toLowerCase();
      const act = actions.filter((a) => a._l!.includes(ql));
      items = [
        ...act,
        ...hits.map(({ doc }) => ({ label: `${mark(doc.title, ts)}`, href: doc.url, hint: doc.kind })),
      ];
    }
    sel = 0;
    render(false);
  };
  const warmIndex = () => { if (document.readyState === 'complete') void loadIndex().catch(() => {}); };
  const open = () => {
    input.value = '';
    items = actions;
    sel = 0;
    render(false);
    if (!dlg.open) dlg.showModal();
    if (document.activeElement !== input) requestAnimationFrame(() => input.focus({ preventScroll: true }));
    void loadIndex().catch(() => {});
  };
  const go = (it?: Item) => {
    if (!it) return;
    dlg.close();
    if (it.run) it.run();
    else if (it.href) {
      if (/^https?:/.test(it.href)) window.open(it.href, '_blank', 'noopener');
      else location.href = it.href;
    }
  };
  $$('[data-open-palette]').forEach((b) => {
    b.addEventListener('click', open);
    b.addEventListener('pointerenter', warmIndex, { once: true, passive: true });
    b.addEventListener('focusin', warmIndex, { once: true, passive: true });
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.open ? dlg.close() : open(); }
    else if (e.key === '/' && !typing && !dlg.open) { e.preventDefault(); open(); }
  });
  input.addEventListener('input', () => {
    clearTimeout(palTimer);
    if (!input.value.trim()) update();
    else palTimer = window.setTimeout(update, 60);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); render(true); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); render(true); }
    else if (e.key === 'Enter') { e.preventDefault(); go(items[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); dlg.close(); }
  });
  list.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a) return;
    e.preventDefault();
    go(items[Number(a.dataset.i)]);
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

/* ── Mobile menu ── */
const bar = $('[data-bar]');
const menuBtn = $<HTMLButtonElement>('[data-menu]');
const setMenuOpen = (open: boolean) => {
  if (!bar || !menuBtn) return;
  bar.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
};
menuBtn?.addEventListener('click', () => setMenuOpen(!bar?.classList.contains('open')));
$$('#site-nav a').forEach((a) => a.addEventListener('click', () => setMenuOpen(false)));
document.addEventListener('click', (e) => {
  if (bar?.classList.contains('open') && !bar.contains(e.target as Node)) setMenuOpen(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && bar?.classList.contains('open')) {
    setMenuOpen(false);
    menuBtn?.focus();
  }
});

/* ── Pause off-screen infinite decorative animations ── */
if ('IntersectionObserver' in window) {
  const animTargets = $$('.hero, .head-art');
  if (animTargets.length) {
    const animIo = new IntersectionObserver((es) => {
      for (const e of es) e.target.classList.toggle('off', !e.isIntersecting);
    });
    animTargets.forEach((el) => animIo.observe(el));
  }
}

/* ── Jump-to: highlight the section in view; filter chips for lists ── */
const jump = $('[data-jump]');
if (jump) {
  const btn = $<HTMLButtonElement>('.jump-btn', jump)!;
  const links = $$<HTMLAnchorElement>('nav a', jump);
  const label = $('[data-jump-cur]', jump)!;
  const idle = label.textContent ?? 'Jump to';
  const targets = links.map((a) => ({ a, el: document.getElementById(decodeURIComponent(a.hash.slice(1))) })).filter((t) => t.el) as { a: HTMLAnchorElement; el: HTMLElement }[];
  const setOpen = (o: boolean) => { jump.classList.toggle('open', o); btn.setAttribute('aria-expanded', String(o)); };
  btn.addEventListener('click', () => setOpen(!jump.classList.contains('open')));
  links.forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('click', (e) => { if (!jump.contains(e.target as Node)) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && jump.classList.contains('open')) { setOpen(false); btn.focus(); } });

  let tops: number[] = [];
  let threshold = innerHeight * 0.35;
  let lastDocH = 0;
  const measure = () => {
    threshold = innerHeight * 0.35;
    const sy = scrollY;
    tops = targets.map((t) => t.el.getBoundingClientRect().top + sy);
    lastDocH = document.documentElement.scrollHeight;
  };

  let cur: HTMLAnchorElement | null = null;
  const sync = () => {
    if (!tops.length) measure();
    const y = scrollY + threshold;
    let hit: HTMLAnchorElement | null = null;
    for (let i = 0; i < targets.length; i++) {
      if (tops[i] <= y) hit = targets[i].a;
      else break;
    }
    if (hit === cur) return;
    cur?.removeAttribute('aria-current');
    hit?.setAttribute('aria-current', 'true');
    label.textContent = hit?.textContent?.trim() ?? idle;
    cur = hit;
  };
  let tick = 0;
  addEventListener('scroll', () => {
    if (!tick) tick = requestAnimationFrame(() => { tick = 0; sync(); });
  }, { passive: true });
  addEventListener('resize', () => { measure(); sync(); }, { passive: true });
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (document.documentElement.scrollHeight !== lastDocH) { measure(); sync(); }
    }).observe(document.body);
  }
  requestAnimationFrame(() => { measure(); if (scrollY > 0 || location.hash) sync(); });
}
const chips = $('[data-chips]');
if (chips) {
  const btns = $$<HTMLButtonElement>('[data-filter]', chips);
  const items = $$('[data-cats]');
  const note = $('[data-filter-empty]');
  const apply = (key: string) => {
    let n = 0;
    items.forEach((el) => {
      const ok = !key || (el.dataset.cats ?? '').split(' ').includes(key);
      el.hidden = !ok;
      if (ok) n++;
    });
    if (note) note.hidden = n > 0;
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === key)));
  };
  btns.forEach((b) => b.addEventListener('click', () => { apply(b.dataset.filter ?? ''); history.replaceState(null, '', b.dataset.filter ? `#${b.dataset.filter}` : location.pathname); }));
  const h = decodeURIComponent(location.hash.slice(1));
  if (h && btns.some((b) => b.dataset.filter === h)) apply(h);
}

/* ── Copy buttons (feed link) ── */
$$<HTMLButtonElement>('[data-copy]').forEach((b) => {
  const span = $('span', b);
  const before = span?.textContent ?? '';
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy ?? ''); if (span) span.textContent = 'Copied'; announce('Feed link copied to clipboard'); } catch { if (span) span.textContent = 'Copy failed'; announce('Copy failed'); }
    setTimeout(() => { if (span) span.textContent = before; }, 1800);
  });
});

/* ── The desk: things you can pick up and move (mouse and pen; touch just follows the links) ── */
const desk = $('[data-desk]');
if (desk) {
  const hint = $('.drag-hint', desk);
  let z = 20;
  $$('.obj', desk).forEach((el) => {
    let sx = 0, sy = 0, ox = 0, oy = 0, cx = 0, cy = 0, moved = false, drag = false;
    let bounds = { left: 0, right: 0, top: 0, bottom: 0 };
    const num = (v: string) => parseFloat(el.style.getPropertyValue(v)) || 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      drag = true; moved = false;
      sx = e.clientX; sy = e.clientY; ox = num('--dx'); oy = num('--dy');
      const r = el.getBoundingClientRect();
      bounds = desk.getBoundingClientRect();
      cx = r.left + r.width / 2 - ox; cy = r.top + r.height / 2 - oy;
      el.setPointerCapture(e.pointerId);
      el.style.zIndex = String(++z);
      el.classList.add('dragging');
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.hypot(dx, dy) > 4) { moved = true; hint?.classList.add('gone'); }
      const nx = Math.min(bounds.right - cx, Math.max(bounds.left - cx, ox + dx));
      const ny = Math.min(bounds.bottom - cy, Math.max(bounds.top - cy, oy + dy));
      el.style.setProperty('--dx', `${nx}px`);
      el.style.setProperty('--dy', `${ny}px`);
    });
    const end = () => { drag = false; el.classList.remove('dragging'); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } });
    el.addEventListener('dragstart', (e) => e.preventDefault());
  });
}

/* ── Article aids ── */
const prose = $('.prose');
if (prose) {
  // Batch layout reads before DOM mutations to prevent forced synchronous reflow.
  const overflowingMath = $$<HTMLElement>('.katex-display', prose).filter((el) => el.scrollWidth > el.clientWidth);
  for (const el of overflowingMath) {
    el.tabIndex = 0;
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Math formula, scrolls sideways if it does not fit');
  }

  // Heading anchors
  const headings = $$('h2[id],h3[id],h4[id]', prose);
  headings.forEach((h) => {
    const a = document.createElement('a');
    a.className = 'anchor';
    a.href = `#${h.id}`;
    a.textContent = '#';
    a.setAttribute('aria-label', `Link to “${h.textContent}”`);
    h.prepend(a);
  });
  // Copy buttons (code blocks are wrapped at build time by rehype-code-block)
  $$<HTMLButtonElement>('.code-wrap .copy', prose).forEach((btn) => {
    const pre = $('pre', btn.closest('.code-wrap')!);
    if (!pre) return;
    btn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(pre.innerText); btn.textContent = 'Copied'; announce('Code copied to clipboard'); } catch { btn.textContent = 'Copy failed'; announce('Copy failed'); }
      setTimeout(() => (btn.textContent = 'Copy'), 1800);
    });
  });
  // Progress bar (zero-reflow during scroll via cached prose bounds)
  const bar = $('.progress');
  if (bar) {
    let ptick = 0;
    let proseTop = 0;
    let proseTotal = 1;
    const measureBar = () => {
      const r = prose.getBoundingClientRect();
      proseTop = r.top + scrollY;
      proseTotal = Math.max(1, r.height - innerHeight * 0.6);
    };
    const upd = () => {
      const pct = Math.min(1, Math.max(0, (scrollY - proseTop) / proseTotal));
      bar.style.transform = `scaleX(${pct})`;
    };
    addEventListener('scroll', () => {
      if (!ptick) ptick = requestAnimationFrame(() => { ptick = 0; upd(); });
    }, { passive: true });
    addEventListener('resize', () => { measureBar(); upd(); }, { passive: true });
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => { measureBar(); upd(); }).observe(prose);
    }
    requestAnimationFrame(() => { measureBar(); upd(); });
  }
  // TOC scrollspy
  const links = $$<HTMLAnchorElement>('.toc a');
  if (links.length && 'IntersectionObserver' in window) {
    const map = new Map(links.map((a) => [a.hash.slice(1), a]));
    let activeLink: HTMLAnchorElement | null = null;
    const spy = new IntersectionObserver((es) => {
      for (const e of es) {
        if (e.isIntersecting) {
          const nextLink = map.get(e.target.id) ?? null;
          if (nextLink && nextLink !== activeLink) {
            activeLink?.classList.remove('on');
            nextLink.classList.add('on');
            activeLink = nextLink;
          }
        }
      }
    }, { rootMargin: '-15% 0px -75% 0px' });
    headings.forEach((h) => spy.observe(h));
  }
}
