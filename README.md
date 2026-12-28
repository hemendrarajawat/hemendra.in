# hemendra.in

[![Built with Astro](https://img.shields.io/badge/Built%20with-Astro-BC52EE?logo=astro&logoColor=white)](https://astro.build)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.23.4-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Deploy to GitHub Pages](https://github.com/hemendrarajawat/hemendra.in/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/hemendrarajawat/hemendra.in/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE.md)

The personal website, portfolio, career timeline, and digital notebook of **Hemendra Singh Rajawat** — live at **[hemendra.in](https://hemendra.in)**.

It's a home for my work across **Salesforce, Agentforce, and Generative AI delivery**, alongside after-hours **machine learning experiments**, open-source projects, and long-form notes written in the open.

![Starting view of hemendra.in](docs/home-preview.png)
*The starting view: an interactive desk of draggable objects, live India time, frosted navigation, and quick search.*

---

## What's Inside

- **Interactive Home (`/`)** — A warm paper-and-ink canvas with a draggable desk of objects (notebook, sticky note, polaroid, stickers), live India time, rotating greeting, and selected highlights.
- **About & Career (`/about/`, `/experience/`)** — Background, engineering principles, interactive career timeline, certifications, awards, education, and downloadable resume (`/home/hemendra_resume.pdf`).
- **Projects (`/projects/`)** — Case studies and side builds across AI/ML, web apps, and developer tools.
- **Blog & Notes (`/blog/`, `/tags/`, `/categories/`)** — Technical articles featuring build-time KaTeX math, Shiki syntax highlighting, and paired output blocks.
- **Fast Search & Feeds** — Press `/` or `⌘K` anywhere to search posts, projects, and pages; subscribe via `/rss.xml` or `/index.xml`.
- **Light & Dark Modes** — Warm paper in daylight, dark espresso at night, with fixed pastel accents and self-hosted `Plus Jakarta Sans` typography.

---

## Getting Started (Local Development)

### 1. Prerequisites

Make sure your machine has:

- **Node.js `22.23.4` or newer** (includes `npm`). You can install or switch versions via [nvm](https://github.com/nvm-sh/nvm), Homebrew (`brew install node`), or [nodejs.org](https://nodejs.org/).
- **Git** for cloning the repository.

Verify your versions in a terminal:

```bash
node -v   # should be v22.23.4 or higher
npm -v
```

### 2. Clone & Install

```bash
git clone https://github.com/hemendrarajawat/hemendra.in.git
cd hemendra.in
npm install
```

### 3. Run the Dev Server

```bash
npm run dev
```

- Open **[http://localhost:4321](http://localhost:4321)** to browse the site with live reload (draft posts are visible in dev mode).
- Open **[http://localhost:4321/keystatic](http://localhost:4321/keystatic)** to use the local Keystatic CMS UI for editing blog posts, projects, career roles, and site JSON data without touching raw files. *(Keystatic is automatically excluded from production builds.)*

### 4. Common Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the Astro dev server (`http://localhost:4321`) and local Keystatic editor (`/keystatic`). |
| `npm run check` | Runs `astro check` to type-check `.astro` and `.ts` files. |
| `npm run build` | Builds the static production site into `dist/` and generates responsive AVIF/WebP image variants. |
| `npm run preview` | Builds the production site and serves `dist/` locally for final inspection. |

---

## Project Structure

```text
├── public/                 # Static assets served as-is (fonts, illustrations, logos, resume PDF, CNAME, rss.xsl)
├── src/
│   ├── content/            # Markdown collections: blog/, projects/, experience/, pages/ (schema in src/content.config.ts)
│   ├── data/               # Structured JSON for site settings, home, about, career, and labels
│   ├── pages/              # Astro routes (home, about, experience, projects, blog, tags, categories, search, feeds, 404)
│   ├── components/         # UI & art components (Desk, Timeline, Gantt, Palette, Picture, Header, Footer, ...)
│   ├── layouts/            # Base.astro (HTML head, SEO/JSON-LD, theme bootstrap, GA4 loader)
│   ├── lib/                # Helpers for content queries, profile data, RSS feeds, and image optimization
│   ├── plugins/            # Remark/Rehype plugins (math, output panels, code titles, table wrappers, images)
│   ├── scripts/            # Client-side interactivity (theme toggle, command palette, desk drag behaviour)
│   └── styles/             # Modular CSS (core.css tokens/layout, home.css, article.css, career.css, ...)
├── keystatic.config.ts     # Local CMS schema (active in dev mode only)
├── astro.config.mjs        # Astro, Markdown, Shiki, KaTeX, and image optimization config
└── .github/                # CI validation, GitHub Pages deploy, Dependabot, and issue templates
```

---

## Content & Customization Notes

- **Drafts:** Add `draft: true` to a blog post or project's front matter to preview it locally in `npm run dev` while keeping it out of production builds.
- **Site & Social Config:** Site metadata, navigation links, contact email, GA4 ID, and social profiles live in [`src/data/site.json`](src/data/site.json) (consumed via [`src/lib/content.ts`](src/lib/content.ts)). A social button automatically appears once its URL is filled in.
- **Resume & Career Data:** Roles in [`src/content/experience/`](src/content/experience/) (`start` / `end` as `YYYY-MM`; omit `end` for current roles) drive the career timeline and Gantt chart. Skills, certifications, awards, and education live in [`src/data/career.json`](src/data/career.json) and should stay aligned with [`public/home/hemendra_resume.pdf`](public/home/hemendra_resume.pdf).
- **Math & Currency:** Formulas (`$...$` / `$$...$$`) are rendered at build time with KaTeX. Escape literal currency dollar signs in prose as `\$` so they aren't treated as math delimiters.
- **Code Output Blocks:** A fenced code block tagged `output` attaches as a labelled **Output** panel to the code block right above it (handled by [`src/plugins/remark-output-block.mjs`](src/plugins/remark-output-block.mjs)).
- **RSS Permalinks:** Feeds are served at both `/rss.xml` and `/index.xml` (kept from the earlier Hugo setup) using [`public/rss.xsl`](public/rss.xsl). Keep existing post slugs and links unchanged so feed readers don't show duplicate entries.
- **Privacy-First Analytics:** Google Analytics 4 (`gaId` in `src/data/site.json`) loads lazily only when **Do Not Track** is off and uses `client_storage: 'none'`. If you change this behaviour, update [`src/content/pages/privacy.md`](src/content/pages/privacy.md) to match.

---

## CI & Deployment

Two workflows in [`.github/workflows/`](.github/workflows/) handle validation and publishing:

| Workflow | Trigger | Action |
| --- | --- | --- |
| [`validate.yml`](.github/workflows/validate.yml) | Pull requests to `main`, manual | Runs `npm ci`, `npm run check`, and `npm run build` without publishing. |
| [`deploy.yml`](.github/workflows/deploy.yml) | Push to `main`, manual, 1st of every month | Runs `npm ci --omit=dev` and `npm run build`, then deploys `dist/` to GitHub Pages. |

The monthly scheduled build keeps computed role durations and the footer copyright year fresh. Dependabot ([`.github/dependabot.yml`](.github/dependabot.yml)) checks for GitHub Actions updates weekly and grouped npm minor/patch updates monthly.

### Repository Settings Checklist

- **Settings → Pages → Source:** `GitHub Actions`
- **Custom domain:** `hemendra.in` with **Enforce HTTPS** enabled (matched by [`public/CNAME`](public/CNAME))
- **Optional:** Require the `validate` status check before merging into `main` (**Settings → Branches**)

---

## License

The source code (Astro components, layouts, styles, scripts, and configuration) is licensed under the **MIT License** — see [`LICENSE.md`](LICENSE.md).

**Content exception:** Personal writing, biography, career data (`src/content/`, `src/data/`), photographs, resume files, and third-party company/university logos (`public/logos/`) are **not** covered by the MIT License. If you fork this repository for your own site, please replace all personal content and logos with your own.
