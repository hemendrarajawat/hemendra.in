# hemendra.in

Personal site of Hemendra Singh Rajawat, built with [Astro](https://astro.build) (previously Hugo + PaperMod).

Needs Node 22.23.4 or newer.

```bash
npm install
npm run dev      # http://localhost:4321
npm run check    # type-check .astro and .ts files
npm run build    # static output in dist/
```

## Design
- Warm paper, terracotta and cobalt accents, soft pastels. Dark mode swaps the paper/ink tokens; the pastels stay fixed. Colours and spacing are CSS variables at the top of `src/styles/global.css`.
- Type: [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans), self-hosted in `public/fonts/`.
- The home hero is a desk of objects you can drag around (`src/components/Desk.astro`, behaviour in `src/scripts/site.ts`). Illustrations on the other pages are in `public/illustrations/`; small hand-built SVG art is in `src/components/Art.astro`.
- Resume facts that don't live in a collection (stats, skills, certifications, awards, education, leadership) are in `src/lib/profile.ts`. `public/home/hemendra_resume.pdf` is the latest resume; keep the two in step.
- Social buttons (footer, About, quick-search) come from `SOCIALS` in `src/lib/content.ts`: a profile appears once its URL is filled in `SITE.social`. The site origin and repo URL (`SITE.url`, `SITE.repo`) live there too.

## Project layout
```
src/
  content/      blog, projects, experience, pages (Markdown, validated by src/content.config.ts)
  pages/        routes: home, about, blog, projects, experience, tags, categories, search, privacy, 404, feeds
  components/   Astro components (Desk, Art, Timeline, Subnav, Palette, ...)
  layouts/      Base.astro (head, SEO, JSON-LD, header/footer)
  lib/          content.ts (site settings, socials), profile.ts (resume facts), feed.ts (RSS)
  plugins/      remark/rehype plugins used by astro.config.mjs
  scripts/      site.ts (client-side behaviour)
  styles/       global.css (design tokens and all styles)
public/         static files served as-is: fonts, illustrations, logos, post images, CNAME, resume PDF
.github/        workflows (validate, deploy), dependabot.yml, issue template
```

## Content
- `src/content/blog/*.md`: notes (`draft: true` hides a post from production builds)
- `src/content/projects/*.md`: projects (`stack`, `links`, `cover`, `accent`, `status`, `kind` in front matter)
- `src/content/experience/*.md`: roles (`start`/`end` as `YYYY-MM`; omit `end` for current; optional `logo`, `place`, `summary`, `highlights`). The career chart and timelines are drawn from these.
- `src/content/pages/privacy.md`: privacy policy
- Static assets live in `public/` (images keep their old URLs; `public/CNAME` = hemendra.in)

Math (`$$…$$`) is rendered at build time with KaTeX; code blocks use Shiki with light/dark themes. Escape a currency `$` in prose as `\$`, or remark-math treats the text between two dollar signs as a formula. A fenced block tagged `output` becomes a labelled "Output" panel attached to the code above it (`src/plugins/remark-output-block.mjs`), and tables get a scroll wrapper (`src/plugins/rehype-table-wrap.mjs`).

The feed is served at both `/rss.xml` and `/index.xml` (the old Hugo address, which existing subscribers use), styled by `public/rss.xsl`. Do not change post guids or links, or readers will show duplicates.

Press `/` or `⌘K` on the site for quick search (it reads `/search.json`).

Analytics is Google Analytics 4 (`SITE.gaId` in `src/lib/content.ts`). It loads only when Do Not Track is off and stores nothing in the browser (`client_storage: 'none'`). If you change this, update `src/content/pages/privacy.md` to match.

## CI and deploying
Two workflows in `.github/workflows/`:

| Workflow | Runs on | Does |
| --- | --- | --- |
| `validate.yml` | pull requests into `main`, manual | `npm ci`, `npm run check`, `npm run build`. Publishes nothing. |
| `deploy.yml` | push to `main`, manual, 1st of every month | `npm ci`, `npm run build`, then publishes `dist/` to GitHub Pages. |

The monthly run exists because role durations and the footer year are computed at build time. `validate.yml` uses its own concurrency group, so it can never cancel a deploy. Dependabot (`.github/dependabot.yml`) proposes GitHub Actions updates weekly and grouped npm updates monthly.

One-time repository settings:
- Settings → Pages → Source: **GitHub Actions**; custom domain `hemendra.in`; enforce HTTPS.
- The old Hugo setup needed an Actions variable `HUGO_VERSION`; it is no longer used and can be deleted.
- Optional: make the `validate` check required on `main` (Settings → Branches).

## Licence
See `LICENSE.md`.
