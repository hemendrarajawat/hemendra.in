---
title: MarkPDF
description: >-
  A self-hosted Markdown to PDF converter with a live split-pane preview, KaTeX
  math, Mermaid diagrams, syntax highlighting and custom CSS, shipped as a
  container image on GitHub Container Registry.
date: 2026-12-29
lastmod: 2026-12-30
draft: false
tags:
  - next.js
  - typescript
  - puppeteer
  - docker
  - markdown
  - self-hosted
  - web app
categories:
  - Projects
cover: /projects/markpdf/cover.png
accent: sky
stack:
  - Next.js
  - TypeScript
  - Puppeteer
  - Docker
  - unified
  - KaTeX
  - Mermaid
links:
  - label: Source on GitHub
    href: https://github.com/hemendrarajawat/MarkPDF
  - label: Container image
    href: >-
      https://github.com/users/hemendrarajawat/packages/container/package/markpdf
status: Live
kind: Web app · Self-hosted
---
Markdown (`*.md`) is not a new format—it has been around for years (technically since March 9, 2004), and developers have lived in it whether writing docs or opening a `README.md` in a Git repo on GitHub.

In the GenAI era, a much broader audience is working with Markdown every day. Tools like ChatGPT, Google Gemini, and Claude typically output responses in Markdown, which is great in an editor but awkward when you need to share a polished document with teammates or clients. Converting it usually leaves you with two choices: upload your draft to a hosted web converter, or spend an evening wiring up Pandoc and LaTeX locally.

That is why I built MarkPDF—a self-hosted web app that converts Markdown to PDF with a live split-pane preview, rendered locally by headless Chromium in one click.

You might wonder why "self-hosted" matters here. There are two reasons, both rooted in security:

* **Privacy and offline use.** Because it runs on your own machine, your files and content never leave your system, and no analytics or telemetry are sent anywhere. KaTeX, Mermaid, and syntax highlighting are bundled locally, so it works offline too (with Google Fonts falling back to system fonts when disconnected). *This is the tool I use for my own day-to-day work and project docs.*
* **A smaller blast radius for rich rendering.** Markdown documents can mix raw HTML, Mermaid diagrams, and custom CSS—and passing all of that into a headless Chromium renderer creates real XSS, SSRF, and local-file-read risks if exposed as a shared public service. Self-hosting keeps the renderer on your own machine or private network, alongside strict server-side sanitization and request interception.

![MarkPDF split-pane editor with Markdown source on the left and live rendered preview on the right, showing headings, features, syntax-highlighted Python code and math](/projects/markpdf/cover.png)

*The split-pane workspace: Markdown on the left, live preview on the right, and one-click PDF export in the toolbar.*

## What it does

The editor is built for technical documents rather than bare prose, with a few quality-of-life details that make longer drafts comfortable to work on:

* **Live split-pane preview.** Both panes scroll in sync as you type, and the empty state lets you drag and drop `.md` files straight into the workspace.
* **Multi-tab editing.** Open multiple documents side by side, each keeping its own undo and redo history (up to 200 states per tab).
* **Rich technical Markdown.** GitHub Flavored Markdown (tables, task lists, strikethrough), syntax highlighting across 180+ languages via `highlight.js`, inline and display math via KaTeX, and Mermaid diagrams.
* **Typography and page layout.** Choose from 26 Google Fonts grouped across six styles, seven paper sizes (`A3`, `A4`, `A5`, `Letter`, `Legal`, `Tabloid`, `Executive`), configurable margins, optional non-copyable line numbers on code blocks, and a persisted light/dark UI theme.
* **Custom CSS overrides.** Inject your own rules targeting `.preview-content` to adjust spacing, heading colours or code sizing for both the live preview and the exported PDF.

![MarkPDF settings modal showing font category and family picker, paper size, page margin, code block line numbers toggle and custom CSS editor](/projects/markpdf/settings.png)

*Typography, paper size, margins, line numbers and custom CSS live in one modal.*

## How the PDF pipeline works

The browser preview and the exported PDF share the same Markdown pipeline, defined in `lib/markdown.ts`, so what you see on screen matches what lands in the PDF:

1. **Parse and sanitize.** `unified` runs `remark-parse`, `remark-gfm`, and `remark-math`, converts to HTML with `remark-rehype` and `rehype-raw`, and passes through a custom `rehypeSanitizeHtml` step before highlighting or math rendering. That sanitizer strips dangerous elements (`script`, `iframe`, `svg`, `object`, `form`), event handlers, and unsafe URL schemes while keeping task-list checkboxes as disabled inputs.
2. **Highlight and typeset.** `rehype-highlight` formats code fences while leaving `mermaid` blocks as plain text, and `rehype-katex` renders math expressions.
3. **Assemble the print document.** `lib/pdf-html.ts` wraps the HTML body with `styles/pdf-base.css`, the `highlight.js` theme, KaTeX's stylesheet (rewriting relative `url(fonts/...)` paths to `file://` so Puppeteer's `page.setContent()` resolves bundled KaTeX fonts offline), the chosen Google Font stack, and sanitized custom CSS. Any `language-mermaid` block is converted into `<div class="mermaid">` so the bundled `mermaid.min.js` renders SVGs right before printing.

![MarkPDF empty state showing the drag-and-drop zone on the left and the live preview placeholder on the right](/projects/markpdf/empty-state.png)

*The empty state supports dragging and dropping `.md` files directly into new tabs.*

## Hardening headless Chromium exports

Running Puppeteer behind a POST endpoint (`app/api/generate-pdf/route.ts`) means treating user-supplied Markdown and CSS carefully, even in a self-hosted tool:

* **Request interception (SSRF and file-read guard).** Every network request inside Puppeteer goes through `page.setRequestInterception(true)`. Only `data:` URLs, public `https:` requests (including Google Fonts), and `file://` reads inside the resolved `katex` fonts directory are allowed; private IP ranges, `localhost`, cloud metadata hosts, and arbitrary local file paths are aborted.
* **CSS and payload caps.** Input payloads are bounded (`2,000,000` characters for Markdown, `100,000` for custom CSS), paper dimensions are validated against an allowlist, and `sanitizeCustomCss()` neutralizes `</style>` breakouts, `@import`, `expression()`, and unsafe URL schemes.
* **Bounded concurrency.** Up to three PDF renders run concurrently (`MAX_CONCURRENT_PDFS = 3`), returning HTTP `429` with `Retry-After: 5` if the renderer is busy rather than letting Chromium instances pile up.

## Run it yourself

The quickest way to run MarkPDF is the pre-built container image published to GitHub Container Registry:

```bash
docker run --rm -p 3000:3000 ghcr.io/hemendrarajawat/markpdf:latest
```

Then open `http://localhost:3000` in your browser.

The container is built in `.github/workflows/deploy.yml` after linting, type-checking and a production Next.js build pass. Its `Dockerfile` uses a multi-stage `node:22-bookworm-slim` setup that skips Puppeteer's bundled browser download (`PUPPETEER_SKIP_DOWNLOAD=true`), installs Debian's `chromium` package alongside `fonts-liberation` and `fonts-noto-color-emoji`, runs as the non-root `node` user, and exposes `/api/health` for health checks.

If you prefer to run without Docker or build from source:

```bash
git clone https://github.com/hemendrarajawat/MarkPDF.git
cd MarkPDF

# With Docker Compose
docker compose up --build

# Or natively on macOS / Linux (installs Node.js if missing, builds once, opens browser)
bash start.sh
```

Windows users can double-click `start.bat` after cloning or downloading the repository ZIP.

MarkPDF is MIT-licensed, and the source and container package are available at [github.com/hemendrarajawat/MarkPDF](https://github.com/hemendrarajawat/MarkPDF) and [GitHub Packages](https://github.com/users/hemendrarajawat/packages/container/package/markpdf).
