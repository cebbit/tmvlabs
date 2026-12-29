#!/usr/bin/env node
import { CONTENT } from '../src/data/content.js';
import { PRIVACY_VERSION, privacyCopy } from './privacy.mjs';
import { withAnalytics } from './analytics.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_DIR = path.resolve(__dirname, '..');
const REPO_DIR = path.resolve(SITE_DIR, '..');
const CONTENT_DIR = path.join(REPO_DIR, 'content', 'blog');
const INDEX_OUT = path.join(SITE_DIR, 'src', 'data', 'blogIndex.json');
const DIST_DIR = path.join(SITE_DIR, 'dist');
const DIST_EN_DIR = path.join(SITE_DIR, 'dist-en');

const RU_ORIGIN = 'https://tmvlabs.ru';
const EN_ORIGIN = 'https://labs.tmvshot.app';
const TG_URL = 'https://t.me/cebbit';
const EMAIL = 'cebbittmv@gmail.com';
const DEMO_BOT_RU = 'https://t.me/tmvlabs_demo_bot?start=ru';
const DEMO_BOT_EN = 'https://t.me/tmvlabs_demo_bot?start=en';

const RU_ONLY_VIDEOS = new Set([
  'ru-tmv-hub.mp4',
  'ru-valyx.mp4',
  'ru-ai-bot.mp4',
  'ru-progadget-bot.mp4',
  'aksinya.mp4',
  'proservice.mp4',
]);

const TMV_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 628 188" class="brand-svg" aria-hidden="true" focusable="false"><path fill="currentColor" d="M 0 0 L 170 0 L 170 35 L 105 35 L 105 188 L 65 188 L 65 35 L 0 35 Z"/><path fill="currentColor" d="M 189 0 L 239 0 L 296.5 132.69 L 354 0 L 379 0 L 452 188 L 410 188 L 363.94 69.37 L 312.53 188 L 280.47 188 L 229 69.23 L 229 188 L 189 188 Z"/><path fill="currentColor" d="M 400 0 L 442 0 L 494.5 135.21 L 547 0 L 589 0 L 516 188 L 473 188 Z"/><rect x="607" y="0" width="21" height="21" fill="#D93829"/></svg>`;

const CYR_MAP = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

function slugifyHeading(text, usedIds) {
  const lower = text.toLowerCase();
  let out = '';
  for (const ch of lower) {
    if (CYR_MAP[ch] !== undefined) out += CYR_MAP[ch];
    else if (/[a-z0-9]/.test(ch)) out += ch;
    else out += '-';
  }
  let base = out.replace(/-+/g, '-').replace(/^-|-$/g, '') || 'section';
  let candidate = base;
  let n = 2;
  while (usedIds.has(candidate)) {
    candidate = `${base}-${n++}`;
  }
  usedIds.add(candidate);
  return candidate;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(str) {
  return escapeHtml(str).replace(/'/g, '&apos;');
}

function safeJsonLd(obj) {
  return JSON.stringify(obj, null, 2).replace(/<\//g, '<\\/');
}

function parseScalar(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    return JSON.parse(trimmed);
  }
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    const inner = trimmed.slice(1, -1);
    if (trimmed.startsWith('"')) {
      return inner.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
    return inner.replace(/''/g, "'");
  }
  if (/^-?\d+$/.test(trimmed)) return Number.parseInt(trimmed, 10);
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  return trimmed;
}

function parseFrontmatter(rawContent, filePath) {
  const normalized = rawContent.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    throw new Error(`Missing YAML frontmatter start in ${filePath}`);
  }
  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    throw new Error(`Missing YAML frontmatter closing delimiter in ${filePath}`);
  }
  const yamlBlock = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();
  const data = {};
  const lines = yamlBlock.split('\n');
  let inFaq = false;
  let currentFaq = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;

    if (inFaq) {
      const qMatch = line.match(/^\s*-\s+q:\s*(.*)$/);
      if (qMatch) {
        currentFaq = { q: String(parseScalar(qMatch[1])), a: '' };
        data.faq.push(currentFaq);
        continue;
      }
      const aMatch = line.match(/^\s+a:\s*(.*)$/);
      if (aMatch && currentFaq) {
        currentFaq.a = String(parseScalar(aMatch[1]));
        continue;
      }
      if (/^[a-zA-Z0-9_]+:/.test(line)) {
        inFaq = false;
        currentFaq = null;
      } else {
        throw new Error(`Unexpected line in faq block (${filePath}:${i + 2}): ${line}`);
      }
    }

    const kvMatch = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kvMatch) {
      throw new Error(`Invalid frontmatter line (${filePath}:${i + 2}): ${line}`);
    }
    const [, key, rest] = kvMatch;
    if (key === 'faq' && !rest.trim()) {
      data.faq = [];
      inFaq = true;
      currentFaq = null;
    } else {
      data[key] = parseScalar(rest);
    }
  }

  return { data, body };
}

function renderInline(text) {
  const codeTokens = [];
  let work = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length;
    codeTokens.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  work = escapeHtml(work);

  work = work.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const cleanHref = href.replace(/&amp;/g, '&');
    const isExternal = /^https?:\/\//i.test(cleanHref);
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${escapeHtml(cleanHref)}"${attrs}>${label}</a>`;
  });

  work = work.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  work = work.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');

  work = work.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)]);
  return work;
}

function parseTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const htmlParts = [];
  const toc = [];
  const usedIds = new Set();
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const langClass = trimmed.slice(3).trim();
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      const cls = langClass ? ` class="lang-${escapeHtml(langClass)}"` : '';
      htmlParts.push(`<pre><code${cls}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    const hMatch = trimmed.match(/^(#{2,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const rawText = hMatch[2].trim();
      const id = slugifyHeading(rawText, usedIds);
      if (level === 2) {
        toc.push({ id, text: rawText });
      }
      htmlParts.push(`<h${level} id="${id}">${renderInline(rawText)}</h${level}>`);
      i += 1;
      continue;
    }

    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())
    ) {
      const headers = parseTableRow(trimmed);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((cell) => `<td>${renderInline(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      htmlParts.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      htmlParts.push(`<blockquote><p>${renderInline(quoteLines.join(' '))}</p></blockquote>`);
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      htmlParts.push(`<ul>${items.map((it) => `<li>${renderInline(it)}</li>`).join('')}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      htmlParts.push(`<ol>${items.map((it) => `<li>${renderInline(it)}</li>`).join('')}</ol>`);
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^#{2,3}\s+/.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('> ') &&
      !(lines[i].trim().startsWith('|') && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim()))
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    htmlParts.push(`<p>${renderInline(paraLines.join(' '))}</p>`);
  }

  return { html: htmlParts.join('\n'), toc };
}

function loadArticles() {
  const articles = { ru: [], en: [] };
  const requiredFields = [
    'slug',
    'lang',
    'title',
    'metaTitle',
    'description',
    'publishedAt',
    'updatedAt',
    'category',
    'tags',
    'readingTime',
    'tldr',
    'keywords',
    'author',
    'authorRole',
    'ctaTitle',
    'ctaText',
    'faq',
  ];

  for (const lang of ['ru', 'en']) {
    const dir = path.join(CONTENT_DIR, lang);
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      if (raw.includes('\u2014')) {
        throw new Error(`Em-dash (U+2014) found in ${fullPath}`);
      }
      const { data, body } = parseFrontmatter(raw, fullPath);
      const expectedSlug = file.replace(/\.md$/, '');
      for (const field of requiredFields) {
        if (data[field] === undefined || data[field] === '') {
          throw new Error(`Missing required field "${field}" in ${fullPath}`);
        }
      }
      if (data.slug !== expectedSlug) {
        throw new Error(`Slug "${data.slug}" does not match filename "${expectedSlug}" in ${fullPath}`);
      }
      if (data.lang !== lang) {
        throw new Error(`Lang "${data.lang}" does not match folder "${lang}" in ${fullPath}`);
      }
      if (!/^[a-z0-9-]+$/.test(data.slug)) {
        throw new Error(`Invalid slug "${data.slug}" in ${fullPath}`);
      }
      if (!Array.isArray(data.tags) || !Array.isArray(data.keywords) || !Array.isArray(data.faq)) {
        throw new Error(`tags, keywords, and faq must be arrays in ${fullPath}`);
      }
      const { html, toc } = renderMarkdown(body);
      articles[lang].push({
        ...data,
        altSlug: data.altSlug || '',
        ogImage: data.ogImage || (lang === 'en' ? 'assets/shots/en/tmvhub.jpg' : 'assets/shots/tmvhub.jpg'),
        body,
        html,
        toc,
        sourcePath: fullPath,
      });
    }
  }

  const bySlug = {
    ru: new Map(articles.ru.map((p) => [p.slug, p])),
    en: new Map(articles.en.map((p) => [p.slug, p])),
  };

  for (const lang of ['ru', 'en']) {
    const other = lang === 'ru' ? 'en' : 'ru';
    for (const post of articles[lang]) {
      if (post.altSlug) {
        const pair = bySlug[other].get(post.altSlug);
        if (!pair) {
          throw new Error(`Missing altSlug "${post.altSlug}" (${other}) referenced by ${post.sourcePath}`);
        }
        if (pair.altSlug !== post.slug) {
          throw new Error(`Non-reciprocal altSlug between ${post.slug} and ${pair.slug}`);
        }
      }
    }
    articles[lang].sort((a, b) => {
      if (a.publishedAt !== b.publishedAt) return b.publishedAt.localeCompare(a.publishedAt);
      return a.slug.localeCompare(b.slug);
    });
  }

  return articles;
}

function formatDate(iso, lang) {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  if (lang === 'ru') return `${d}.${m}.${y}`;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[Number(m) - 1] || m} ${Number(d)}, ${y}`;
}

function canonicalArticleUrl(lang, slug) {
  return lang === 'ru' ? `${RU_ORIGIN}/blog/${slug}/` : `${EN_ORIGIN}/blog/${slug}/`;
}

function canonicalBlogIndexUrl(lang) {
  return lang === 'ru' ? `${RU_ORIGIN}/blog/` : `${EN_ORIGIN}/blog/`;
}

function buildBlogCss() {
  return `/* TMV Labs Swiss Topo Editorial Blog Stylesheet */
:root {
  --bg: #f2f5f3;
  --surface: #ffffff;
  --surface-2: #e5ece8;
  --ink: #101917;
  --ink-soft: #3c4b47;
  --ink-muted: #5a6c67;
  --accent: #c83e2b;
  --accent-hover: #a62f1f;
  --accent-2: #17596e;
  --accent-soft: #faeae7;
  --accent-on-dark: #f47c6a;
  --dark-bg: #101c1a;
  --dark-surface: rgba(255, 255, 255, 0.06);
  --dark-ink: #f2f5f3;
  --dark-border: rgba(242, 245, 243, 0.14);
  --border: rgba(16, 25, 23, 0.13);
  --border-subtle: rgba(16, 25, 23, 0.08);
  --header-bg: rgba(242, 245, 243, 0.92);
  --telemetry-bg: #101c1a;
  --telemetry-ink: #e5ece8;
  --telemetry-muted: #8fa39d;
  --font-display: "Source Serif 4", Georgia, "Times New Roman", serif;
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html {
  background-color: var(--bg);
  color: var(--ink);
  scroll-behavior: smooth;
  overflow-x: hidden;
}

body {
  margin: 0;
  font-family: var(--font-sans);
  background-color: var(--bg);
  background-image:
    linear-gradient(to right, rgba(16, 25, 23, 0.035) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(16, 25, 23, 0.035) 1px, transparent 1px);
  background-size: 48px 48px;
  color: var(--ink);
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
  overflow-x: hidden;
}

a {
  color: inherit;
  text-decoration: none;
}

.wrap {
  width: 100%;
  max-width: 1360px;
  margin: 0 auto;
  padding-left: 20px;
  padding-right: 20px;
}

@media (min-width: 640px) {
  .wrap {
    padding-left: 40px;
    padding-right: 40px;
  }
}

/* Header + Telemetry */
.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--header-bg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
}

.telemetry-bar {
  display: none;
  background: var(--telemetry-bg);
  color: var(--telemetry-ink);
  border-bottom: 1px solid var(--border);
}

@media (min-width: 768px) {
  .telemetry-bar {
    display: block;
  }
}

.telemetry-inner {
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.06em;
}

.telemetry-left,
.telemetry-right {
  display: flex;
  align-items: center;
  gap: 22px;
}

.telemetry-k {
  color: var(--telemetry-muted);
}

.telemetry-v {
  margin-left: 6px;
  color: var(--telemetry-ink);
}

.live-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--accent-on-dark);
}

.header-inner {
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.brand-link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.brand-svg {
  height: 19px;
  width: auto;
  color: var(--ink);
  display: block;
}

.brand-sep {
  width: 1px;
  height: 18px;
  background: var(--border);
}

.brand-labs {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--ink-soft);
  transform: translateY(1px);
}

.header-nav {
  display: none;
  align-items: center;
  gap: 28px;
  font-size: 14px;
  font-weight: 500;
  color: var(--ink-soft);
}

@media (min-width: 960px) {
  .header-nav {
    display: flex;
  }
}

.header-nav a:hover,
.header-nav a.is-active {
  color: var(--ink);
}

.header-nav a.is-active {
  color: var(--accent);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.mobile-blog-link {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-soft);
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface);
}

@media (min-width: 960px) {
  .mobile-blog-link {
    display: none;
  }
}

.pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 999px;
  padding: 9px 18px;
  font-size: 13px;
  font-weight: 500;
  background: var(--ink);
  color: #ffffff;
  transition: background-color 0.2s ease, transform 0.2s ease;
}

.pill-btn:hover {
  background: var(--accent);
}

.pill-btn-accent {
  background: var(--accent);
  color: #ffffff;
}

.pill-btn-accent:hover {
  background: var(--accent-hover);
}

.pill-btn-light {
  background: var(--dark-ink);
  color: var(--dark-bg);
  font-weight: 600;
}

.pill-btn-light:hover {
  background: #ffffff;
  color: var(--dark-bg);
}

.pill-btn-outline-dark {
  background: transparent;
  color: var(--dark-ink);
  border: 1px solid var(--dark-border);
}

.pill-btn-outline-dark:hover {
  background: rgba(255, 255, 255, 0.1);
}

.progress-track {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  pointer-events: none;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  width: 100%;
  background: var(--accent);
  transform-origin: left center;
  transform: scaleX(0);
}

/* Breadcrumbs & Eyebrow */
.breadcrumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-muted);
  margin-bottom: 22px;
}

.breadcrumbs a:hover {
  color: var(--accent);
}

.breadcrumbs .sep {
  opacity: 0.45;
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent);
  margin: 0 0 12px;
}

.eyebrow-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--accent);
  flex-shrink: 0;
}

/* Blog Index */
.blog-hero {
  padding: 44px 0 36px;
  border-bottom: 1px solid var(--border);
}

.blog-hero h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(34px, 5vw, 58px);
  font-weight: 400;
  line-height: 1.06;
  letter-spacing: -0.028em;
  max-width: 820px;
}

.blog-hero-sub {
  margin: 18px 0 0;
  max-width: 640px;
  font-size: 17px;
  color: var(--ink-soft);
  line-height: 1.62;
}

/* Studio Board Grid */
.studio-board {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  border-top: 1px solid var(--border);
  border-left: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.55);
}

@media (min-width: 768px) {
  .studio-board-2 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.studio-slot {
  position: relative;
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.72);
  transition: background-color 0.2s ease;
}

.studio-slot:hover {
  background: #ffffff;
}

.cross {
  position: absolute;
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1;
  color: var(--ink-muted);
  opacity: 0.65;
  pointer-events: none;
  user-select: none;
}

.cross-tl { top: -6px; left: -4px; }
.cross-tr { top: -6px; right: -4px; }
.cross-bl { bottom: -6px; left: -4px; }
.cross-br { bottom: -6px; right: -4px; }

.post-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 100%;
  padding: 28px;
  gap: 18px;
}

@media (min-width: 640px) {
  .post-card {
    padding: 34px;
  }
}

.post-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-muted);
}

.post-meta .cat {
  color: var(--accent);
  font-weight: 500;
}

.meta-dot {
  width: 3px;
  height: 3px;
  border-radius: 999px;
  background: var(--ink-muted);
  opacity: 0.6;
}

.post-card-title {
  margin: 12px 0 0;
  font-family: var(--font-display);
  font-size: clamp(24px, 2.5vw, 31px);
  font-weight: 400;
  line-height: 1.14;
  letter-spacing: -0.02em;
  color: var(--ink);
  transition: color 0.2s ease;
}

.post-card:hover .post-card-title {
  color: var(--accent);
}

.post-card-desc {
  margin: 12px 0 0;
  font-size: 15px;
  line-height: 1.6;
  color: var(--ink-soft);
}

.post-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--border-subtle);
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink);
}

.post-card:hover .read-more {
  color: var(--accent);
}

.tags-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-chip {
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.05em;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--ink-soft);
}

/* Article Layout */
.article-shell {
  padding-top: 36px;
  padding-bottom: 64px;
}

.article-head {
  padding-bottom: 30px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 36px;
}

.article-head h1 {
  margin: 10px 0 18px;
  font-family: var(--font-display);
  font-size: clamp(32px, 4.4vw, 52px);
  font-weight: 400;
  line-height: 1.08;
  letter-spacing: -0.028em;
  max-width: 920px;
}

.article-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 36px;
  align-items: start;
}

@media (min-width: 1040px) {
  .article-grid {
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 52px;
  }
}

.article-main {
  min-width: 0;
  max-width: 780px;
}

.tldr-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px 22px;
  margin-bottom: 30px;
}

.tldr-label {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent);
  margin-bottom: 8px;
}

.tldr-box p {
  margin: 0;
  font-size: 16px;
  line-height: 1.62;
  color: var(--ink);
}

.toc-mobile {
  margin-bottom: 28px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 16px 20px;
}

@media (min-width: 1040px) {
  .toc-mobile {
    display: none;
  }
}

.toc-mobile summary {
  cursor: pointer;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-muted);
  font-weight: 600;
}

.article-aside {
  display: none;
}

@media (min-width: 1040px) {
  .article-aside {
    display: flex;
    flex-direction: column;
    gap: 20px;
    position: sticky;
    top: 116px;
  }
}

.aside-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 20px;
}

.aside-title {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-muted);
  margin: 0 0 12px;
}

.toc-list {
  list-style: none;
  padding: 0;
  margin: 10px 0 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.toc-list a {
  display: block;
  font-size: 13.5px;
  line-height: 1.4;
  color: var(--ink-soft);
  padding-left: 10px;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.toc-list a:hover {
  color: var(--accent);
}

/* Prose */
.prose {
  font-size: 17px;
  line-height: 1.74;
  color: var(--ink-soft);
}

.prose p {
  margin: 0 0 20px;
}

.prose h2 {
  margin: 44px 0 16px;
  padding-top: 18px;
  border-top: 1px solid var(--border-subtle);
  font-family: var(--font-display);
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 400;
  line-height: 1.15;
  letter-spacing: -0.022em;
  color: var(--ink);
  scroll-margin-top: 110px;
}

.prose h3 {
  margin: 28px 0 10px;
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  line-height: 1.24;
  color: var(--ink);
  scroll-margin-top: 110px;
}

.prose ul,
.prose ol {
  margin: 0 0 22px;
  padding-left: 22px;
}

.prose li {
  margin-bottom: 10px;
}

.prose strong {
  color: var(--ink);
  font-weight: 600;
}

.prose a {
  color: var(--accent);
  font-weight: 600;
  text-decoration: none;
}
.prose a:hover, .footer-legal :is(a,button):hover { color: var(--ink); background: var(--accent-soft); }
.footer-legal {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 24px;
  width: 100%;
  text-transform: none;
  letter-spacing: normal;
  font: 13px/1.6 var(--font-sans);
  overflow-wrap: anywhere;
}
.footer-legal :is(a,button) {
  color: var(--accent);
  background: transparent;
  font: inherit;
  border: 0;
  padding: 12px 0;
  cursor: pointer;
}
.policy { max-width: 810px; padding-block: clamp(28px,6vw,72px); overflow-wrap: anywhere; }
.policy h1 { font: 400 clamp(34px,6vw,64px)/1.06 var(--font-display); letter-spacing: -0.03em; margin: 24px 0; }
.policy-home { font: 13px/1.5 var(--font-mono); }
.policy-meta { font: 13px/1.5 var(--font-mono); color: var(--ink-soft); margin: -12px 0 20px; }
@media (max-width: 440px) {
  .privacy-page .header-inner { gap: 8px; flex-wrap: wrap; height: auto; padding-block: 10px; }
}
html[data-doc-hidden="true"],
html[data-doc-hidden="true"]::before,
html[data-doc-hidden="true"]::after,
html[data-doc-hidden="true"] *,
html[data-doc-hidden="true"] *::before,
html[data-doc-hidden="true"] *::after {
  animation-play-state: paused !important;
  transition: none !important;
  transition-duration: 0s !important;
  transition-delay: 0s !important;
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after {
    animation-play-state: paused !important;
    transition: none !important;
    transition-duration: 0s !important;
    transition-delay: 0s !important;
  }
}

.prose code {
  font-family: var(--font-mono);
  font-size: 0.88em;
  background: var(--surface-2);
  color: var(--ink);
  padding: 2px 6px;
  border-radius: 6px;
}

.prose pre {
  background: var(--dark-bg);
  color: var(--dark-ink);
  padding: 18px 20px;
  border-radius: 14px;
  overflow-x: auto;
  margin: 0 0 24px;
}

.prose pre code {
  background: transparent;
  color: inherit;
  padding: 0;
}

.prose blockquote {
  margin: 24px 0;
  padding: 14px 20px;
  background: var(--surface);
  border-radius: 0 12px 12px 0;
}

.prose blockquote p {
  margin: 0;
}

.table-wrap {
  width: 100%;
  overflow-x: auto;
  margin: 26px 0 30px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
}

.table-wrap table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14.5px;
  line-height: 1.5;
  min-width: 560px;
}

.table-wrap th {
  text-align: left;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink);
  background: var(--surface-2);
  padding: 13px 16px;
  border-bottom: 1px solid var(--border);
}

.table-wrap td {
  padding: 13px 16px;
  border-bottom: 1px solid var(--border-subtle);
  color: var(--ink-soft);
  vertical-align: top;
}

.table-wrap tr:last-child td {
  border-bottom: none;
}

.table-wrap td:first-child {
  font-weight: 600;
  color: var(--ink);
}

/* FAQ */
.faq-section {
  margin-top: 48px;
  padding-top: 32px;
  border-top: 1px solid var(--border);
}

.faq-section h2 {
  margin: 0 0 20px;
  font-family: var(--font-display);
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 400;
  letter-spacing: -0.022em;
}

.faq-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.faq-item {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 18px 20px;
}

.faq-item summary {
  cursor: pointer;
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  font-weight: 600;
  font-size: 16px;
  color: var(--ink);
}

.faq-item summary::-webkit-details-marker {
  display: none;
}

.faq-item summary::after {
  content: "+";
  font-family: var(--font-mono);
  font-size: 18px;
  color: var(--accent);
  flex-shrink: 0;
}

.faq-item[open] summary::after {
  content: "-";
}

.faq-answer {
  margin: 12px 0 0;
  font-size: 15.5px;
  line-height: 1.65;
  color: var(--ink-soft);
}

/* Author Card */
.author-card {
  margin-top: 44px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 24px 26px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.author-kicker {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
}

.author-name {
  font-family: var(--font-display);
  font-size: 24px;
  color: var(--ink);
  margin: 0;
}

.author-role {
  font-size: 14.5px;
  color: var(--ink-soft);
  margin: 0;
}

.author-bio {
  font-size: 14.5px;
  line-height: 1.6;
  color: var(--ink-soft);
  margin: 4px 0 0;
}

.author-links {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 6px;
  font-family: var(--font-mono);
  font-size: 11.5px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink);
}

.author-links a:hover {
  color: var(--accent);
}

/* Dark CTA Card */
.cta-panel {
  margin-top: 52px;
  border-radius: 22px;
  background: var(--dark-bg);
  border: 1px solid var(--dark-border);
  color: var(--dark-ink);
  padding: 36px 28px;
}

@media (min-width: 640px) {
  .cta-panel {
    padding: 48px 52px;
  }
}

.cta-panel h2 {
  margin: 10px 0 12px;
  font-family: var(--font-display);
  font-size: clamp(28px, 3.6vw, 42px);
  font-weight: 400;
  line-height: 1.1;
  letter-spacing: -0.025em;
  max-width: 720px;
}

.cta-panel p {
  margin: 0;
  max-width: 600px;
  font-size: 16px;
  line-height: 1.6;
  opacity: 0.78;
}

.cta-actions {
  margin-top: 26px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

/* Related */
.related-section {
  margin-top: 56px;
}

.related-section h2 {
  margin: 0 0 18px;
  font-family: var(--font-display);
  font-size: clamp(26px, 3vw, 36px);
  font-weight: 400;
  letter-spacing: -0.022em;
}

/* Footer */
.site-footer {
  margin: 44px 0 40px;
  padding-top: 24px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-muted);
}

.site-footer a:hover {
  color: var(--ink);
}

.footer-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.footer-brand .brand-svg {
  height: 13px;
}
`;
}

function uiStrings(lang) {
  if (lang === 'en') {
    return {
      telemetry: [
        ['PROTOTYPE', 'from 3 days'],
        ['PRICING', 'fixed upfront'],
        ['OWNERSHIP', '100% yours'],
      ],
      telemetryRight: 'OPERATOR-LED PRODUCT STUDIO',
      navHome: 'Home',
      navWork: 'Work',
      navAudit: '30-sec audit',
      navBlog: 'Blog',
      navContact: 'Contact',
      blogEyebrow: 'Field Notes & Engineering Guides',
      blogTitle: 'Systems built in production, broken down without hype',
      blogSub: 'Practical guides on 24/7 AI sales agents, supplier price sync, and custom operations CRMs from our own retail and repair business.',
      blogMetaTitle: 'TMV Labs Blog | AI Agents, Price Sync & Custom CRM Guides',
      blogMetaDesc: 'Practical engineering notes on 24/7 AI sales agents, supplier price sync, and custom repair shop CRMs built and run in real operations.',
      crumbHome: 'Home',
      crumbBlog: 'Blog',
      readMin: 'min read',
      readArticle: 'Read guide',
      tldrLabel: 'Answer first · TL;DR',
      tocTitle: 'Contents',
      faqTitle: 'Frequently asked questions',
      authorKicker: 'Written by the operator',
      authorBio: '21 years in consumer tech, running my own electronics retail and repair business (150+ verified reviews, 5.0 average rating on our shop and service). Every system in TMV Labs runs in daily production first.',
      authorTg: 'Telegram @cebbit',
      authorAllWork: 'Live systems',
      ctaEyebrow: '15-min workflow audit',
      ctaPrimary: 'Message @cebbit on Telegram',
      ctaSecondary: 'Try 30-sec Telegram bot',
      ctaHomeAudit: 'Run audit on site',
      relatedEyebrow: 'Keep reading',
      relatedTitle: 'Next in the TMV Labs blog',
      asideAuditTitle: 'Need an estimate?',
      asideAuditText: 'Get a quick scope and architecture map in 30 seconds.',
      asideAuditBtn: '30-sec demo audit',
      footerName: 'LABS · MAXIM',
      demoBotUrl: DEMO_BOT_EN,
      rssTitle: 'TMV Labs Blog',
    };
  }
  return {
    telemetry: [
      ['ЗАПУСК', 'от 3 дней'],
      ['ЦЕНА', 'фикс до старта'],
      ['ДОСТУПЫ', 'оформлены на тебя'],
    ],
    telemetryRight: 'ПРОДУКТОВАЯ СТУДИЯ · ПРОГАДЖЕТ',
    navHome: 'Главная',
    navWork: 'Кейсы',
    navAudit: 'Демо-аудит',
    navBlog: 'Блог',
    navContact: 'Связаться',
    blogEyebrow: 'Практика и разборы',
    blogTitle: 'Блог TMV Labs: ИИ-боты, прайсы и свои CRM без воды',
    blogSub: 'Разборы реальных систем из практики магазина и сервиса ПроГаджет: как отвечать на Авито 24/7, синхронизировать прайсы и вести учёт без тетрадей.',
    blogMetaTitle: 'Блог TMV Labs | ИИ-боты, Авито, CRM и автоматизация бизнеса',
    blogMetaDesc: 'Практические статьи об ИИ-ботах для Авито 24/7, синхронизации прайсов и своих CRM для сервисного центра на реальном опыте ПроГаджет.',
    crumbHome: 'Главная',
    crumbBlog: 'Блог',
    readMin: 'мин чтения',
    readArticle: 'Читать разбор',
    tldrLabel: 'Короткий ответ · TL;DR',
    tocTitle: 'Содержание',
    faqTitle: 'Частые вопросы',
    authorKicker: 'Автор и практик',
    authorBio: '21 год в технике, собственный магазин и сервис ПроГаджет в Усть-Лабинске (150+ отзывов на Яндекс Картах, рейтинг 5.0, 30+ отзывов на Авито). Каждую систему сначала проверяю в своём бизнесе.',
    authorTg: 'Telegram @cebbit',
    authorAllWork: 'Живые кейсы',
    ctaEyebrow: 'Разбор задачи за 15 минут',
    ctaPrimary: 'Написать @cebbit в Telegram',
    ctaSecondary: 'Открыть демо-бота',
    ctaHomeAudit: 'Пройти аудит на сайте',
    relatedEyebrow: 'Читайте дальше',
    relatedTitle: 'Другие разборы TMV Labs',
    asideAuditTitle: 'Прикинуть задачу?',
    asideAuditText: 'Соберите схему и оценку автоматизации за 30 секунд.',
    asideAuditBtn: 'Демо-аудит 30 сек',
    footerName: 'LABS · МАКСИМ',
    demoBotUrl: DEMO_BOT_RU,
    rssTitle: 'Блог TMV Labs',
  };
}

function renderHead({
  lang,
  title,
  description,
  canonical,
  hreflangs,
  ogType,
  ogImage,
  rootPrefix,
  rssUrl,
  jsonLdScripts,
}) {
  const hreflangTags = hreflangs
    .map((h) => `    <link rel="alternate" hreflang="${escapeHtml(h.lang)}" href="${escapeHtml(h.href)}" />`)
    .join('\n');
  const jsonLdTags = jsonLdScripts
    .map((obj) => `    <script type="application/ld+json">\n${safeJsonLd(obj)}\n    </script>`)
    .join('\n');

  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#090d0c" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
${hreflangTags}
    <link rel="alternate" type="application/rss+xml" title="${escapeHtml(uiStrings(lang).rssTitle)}" href="${escapeHtml(rssUrl)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="${escapeHtml(ogType)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'ru_RU'}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="${rootPrefix}/favicon.ico" sizes="any" />
    <link rel="icon" type="image/svg+xml" href="${rootPrefix}/favicon.svg" />
    <link rel="icon" type="image/png" sizes="32x32" href="${rootPrefix}/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="${rootPrefix}/favicon-16x16.png" />
    <link rel="apple-touch-icon" href="${rootPrefix}/apple-touch-icon.png" />
    <link rel="manifest" href="${rootPrefix}/site.webmanifest" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,300;8..60,400;8..60,500;8..60,600&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="${rootPrefix}/blog.css" />
${jsonLdTags}
  </head>`;
}

function renderHeader({ lang, homeHref, blogHref, isIndex, privacy = false }) {
  const ui = uiStrings(lang);
  return `    <header class="site-header">
      <div class="telemetry-bar">
        <div class="wrap telemetry-inner">
          <div class="telemetry-left">
            ${ui.telemetry
              .map(([k, v]) => `<span><span class="telemetry-k">${escapeHtml(k)}</span><strong class="telemetry-v">${escapeHtml(v)}</strong></span>`)
              .join('')}
          </div>
          <div class="telemetry-right">
            <span><span class="live-dot" aria-hidden="true"></span> ${escapeHtml(ui.telemetryRight)}</span>
          </div>
        </div>
      </div>
      <div class="wrap header-inner">
        <a href="${homeHref}" class="brand-link" aria-label="TMV Labs">
          ${TMV_LOGO_SVG}
          <span class="brand-sep" aria-hidden="true"></span>
          <span class="brand-labs">LABS</span>
        </a>
        <nav class="header-nav" aria-label="Navigation">
          <a href="${homeHref}">${escapeHtml(ui.navHome)}</a>
          <a href="${homeHref}#work">${escapeHtml(ui.navWork)}</a>
          <a href="${homeHref}#demo-audit">${escapeHtml(ui.navAudit)}</a>
          <a href="${blogHref}" class="${privacy ? '' : 'is-active'}">${escapeHtml(ui.navBlog)}</a>
        </nav>
        <div class="header-actions">
          ${isIndex ? '' : `<a href="${blogHref}" class="mobile-blog-link">${escapeHtml(ui.navBlog)}</a>`}
          <a href="${homeHref}#contact" class="pill-btn">${escapeHtml(ui.navContact)}</a>
        </div>
      </div>
      <div class="progress-track" aria-hidden="true"><div id="read-progress" class="progress-bar"></div></div>
    </header>`;
}

function renderFooter({ lang, homeHref, blogHref }) {
  const ui = uiStrings(lang);
  return `    <div class="wrap">
      <footer class="site-footer">
        <a href="${homeHref}" class="footer-brand">
          ${TMV_LOGO_SVG}
          <span>${escapeHtml(ui.footerName)}</span>
        </a>
        <a href="${blogHref}">${escapeHtml(ui.navBlog.toUpperCase())}</a>
        <a href="${TG_URL}" target="_blank" rel="noopener noreferrer">TELEGRAM @CEBBIT</a>
        <a href="mailto:${EMAIL}">${EMAIL.toUpperCase()}</a>
        <span>© 2026</span>
        <div class="footer-legal">
          <span>${CONTENT[lang].operator}<br>${CONTENT[lang].registration}</span>
          <a href="${homeHref}privacy/">${CONTENT[lang].privacy}</a>
          <button type="button" data-cookie-settings>${CONTENT[lang].cookies}</button>
        </div>
      </footer>
    </div>
    <script id="blog-motion">
      (function () {
        function syncVisibility() {
          document.documentElement.dataset.docHidden = String(document.hidden);
        }
        syncVisibility();
        document.addEventListener('visibilitychange', syncVisibility);
        var bar = document.getElementById('read-progress');
        if (!bar) return;
        function update() {
          var max = document.documentElement.scrollHeight - window.innerHeight;
          var r = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
          bar.style.transform = 'scaleX(' + r.toFixed(4) + ')';
        }
        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update, { passive: true });
      })();
    </script>`;
}

function renderBlogIndexPage({ lang, posts, rootPrefix }) {
  const ui = uiStrings(lang);
  const homeHref = '../';
  const blogHref = './';
  const canonical = canonicalBlogIndexUrl(lang);
  const origin = lang === 'ru' ? RU_ORIGIN : EN_ORIGIN;
  const rssUrl = `${origin}/rss.xml`;
  const ogImage = `${origin}/${lang === 'en' ? 'assets/shots/en/tmvhub.jpg' : 'assets/shots/tmvhub.jpg'}`;
  const hreflangs = [
    { lang: 'ru', href: canonicalBlogIndexUrl('ru') },
    { lang: 'en', href: canonicalBlogIndexUrl('en') },
    { lang: 'x-default', href: canonicalBlogIndexUrl('en') },
  ];

  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: ui.blogMetaTitle,
    description: ui.blogMetaDesc,
    url: canonical,
    inLanguage: lang,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: posts.map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: canonicalArticleUrl(lang, p.slug),
        name: p.title,
      })),
    },
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: ui.crumbHome, item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: ui.crumbBlog, item: canonical },
    ],
  };

  const cardsHtml = posts
    .map(
      (post) => `          <article class="studio-slot">
            <span class="cross cross-tl" aria-hidden="true">+</span>
            <a href="./${escapeHtml(post.slug)}/" class="post-card">
              <div>
                <div class="post-meta">
                  <span class="cat">${escapeHtml(post.category)}</span>
                  <span class="meta-dot" aria-hidden="true"></span>
                  <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(formatDate(post.publishedAt, lang))}</time>
                  <span class="meta-dot" aria-hidden="true"></span>
                  <span>${post.readingTime} ${escapeHtml(ui.readMin)}</span>
                </div>
                <h2 class="post-card-title">${escapeHtml(post.title)}</h2>
                <p class="post-card-desc">${escapeHtml(post.tldr)}</p>
              </div>
              <div>
                <div class="tags-row" style="margin-bottom: 16px;">
                  ${post.tags.map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('')}
                </div>
                <div class="post-card-footer">
                  <span>${escapeHtml(post.author)}</span>
                  <span class="read-more">${escapeHtml(ui.readArticle)}</span>
                </div>
              </div>
            </a>
          </article>`
    )
    .join('\n');

  return `${renderHead({
    lang,
    title: ui.blogMetaTitle,
    description: ui.blogMetaDesc,
    canonical,
    hreflangs,
    ogType: 'website',
    ogImage,
    rootPrefix,
    rssUrl,
    jsonLdScripts: [collectionLd, breadcrumbLd],
  })}
  <body>
${renderHeader({ lang, homeHref, blogHref, isIndex: true })}
    <main class="wrap">
      <section class="blog-hero">
        <nav class="breadcrumbs" aria-label="Breadcrumb">
          <a href="${homeHref}">${escapeHtml(ui.crumbHome)}</a>
          <span class="sep" aria-hidden="true">/</span>
          <span aria-current="page">${escapeHtml(ui.crumbBlog)}</span>
        </nav>
        <p class="eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span><span>${escapeHtml(ui.blogEyebrow)}</span></p>
        <h1>${escapeHtml(ui.blogTitle)}</h1>
        <p class="blog-hero-sub">${escapeHtml(ui.blogSub)}</p>
      </section>

      <section style="padding: 36px 0 12px;">
        <div class="studio-board studio-board-2">
          <span class="cross cross-tr" aria-hidden="true">+</span>
          <span class="cross cross-bl" aria-hidden="true">+</span>
          <span class="cross cross-br" aria-hidden="true">+</span>
${cardsHtml}
        </div>
      </section>

      <section class="cta-panel">
        <p class="eyebrow" style="color: var(--accent-on-dark);"><span class="eyebrow-dot" style="background: var(--accent-on-dark);" aria-hidden="true"></span><span>${escapeHtml(ui.ctaEyebrow)}</span></p>
        <h2>${escapeHtml(lang === 'en' ? 'Want to automate your workflow without agency fluff?' : 'Хотите автоматизировать процесс без воды и лишних переплат?')}</h2>
        <p>${escapeHtml(lang === 'en' ? 'Send your website, catalog, or a short description of your bottleneck. Fixed scope before start, prototype from 3 days.' : 'Пришлите прайс, сайт или короткое описание задачи. Фиксируем цену до старта, прототип от 3 дней.')}</p>
        <div class="cta-actions">
          <a href="${TG_URL}" target="_blank" rel="noopener noreferrer" class="pill-btn pill-btn-light">${escapeHtml(ui.ctaPrimary)}</a>
          <a href="${ui.demoBotUrl}" target="_blank" rel="noopener noreferrer" class="pill-btn pill-btn-accent">${escapeHtml(ui.ctaSecondary)}</a>
          <a href="${homeHref}#demo-audit" class="pill-btn pill-btn-outline-dark">${escapeHtml(ui.ctaHomeAudit)}</a>
        </div>
      </section>
    </main>
${renderFooter({ lang, homeHref, blogHref })}
  </body>
</html>
`;
}

function renderArticlePage({ lang, post, relatedPosts, rootPrefix }) {
  const ui = uiStrings(lang);
  const homeHref = '../../';
  const blogHref = '../';
  const canonical = canonicalArticleUrl(lang, post.slug);
  const origin = lang === 'ru' ? RU_ORIGIN : EN_ORIGIN;
  const rssUrl = `${origin}/rss.xml`;
  const ogImage = `${origin}/${post.ogImage.replace(/^\.?\//, '')}`;

  const hreflangs = [{ lang, href: canonical }];
  if (post.altSlug) {
    const otherLang = lang === 'ru' ? 'en' : 'ru';
    const otherHref = canonicalArticleUrl(otherLang, post.altSlug);
    hreflangs.push({ lang: otherLang, href: otherHref });
    hreflangs.push({ lang: 'x-default', href: lang === 'en' ? canonical : otherHref });
  } else {
    hreflangs.push({ lang: 'x-default', href: canonical });
  }

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    inLanguage: lang,
    image: [ogImage],
    keywords: post.keywords.join(', '),
    author: {
      '@type': 'Person',
      name: post.author,
      jobTitle: post.authorRole,
      url: `${origin}/`,
    },
    publisher: {
      '@type': 'Organization',
      name: 'TMV Labs',
      url: `${origin}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${origin}/icon-512.png`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonical,
    },
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: ui.crumbHome, item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: ui.crumbBlog, item: canonicalBlogIndexUrl(lang) },
      { '@type': 'ListItem', position: 3, name: post.title, item: canonical },
    ],
  };

  const jsonLdScripts = [articleLd, breadcrumbLd];
  if (post.faq.length > 0) {
    jsonLdScripts.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: post.faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    });
  }

  const tocItemsHtml = post.toc
    .map((item) => `<li><a href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`)
    .join('\n');

  const faqHtml = post.faq
    .map(
      (item, idx) => `          <details class="faq-item"${idx === 0 ? ' open' : ''}>
            <summary>${escapeHtml(item.q)}</summary>
            <p class="faq-answer">${escapeHtml(item.a)}</p>
          </details>`
    )
    .join('\n');

  const relatedHtml = relatedPosts
    .map(
      (rel) => `          <article class="studio-slot">
            <span class="cross cross-tl" aria-hidden="true">+</span>
            <a href="../${escapeHtml(rel.slug)}/" class="post-card">
              <div>
                <div class="post-meta">
                  <span class="cat">${escapeHtml(rel.category)}</span>
                  <span class="meta-dot" aria-hidden="true"></span>
                  <span>${rel.readingTime} ${escapeHtml(ui.readMin)}</span>
                </div>
                <h3 class="post-card-title">${escapeHtml(rel.title)}</h3>
                <p class="post-card-desc">${escapeHtml(rel.tldr)}</p>
              </div>
              <div class="post-card-footer">
                <time datetime="${escapeHtml(rel.publishedAt)}">${escapeHtml(formatDate(rel.publishedAt, lang))}</time>
                <span class="read-more">${escapeHtml(ui.readArticle)}</span>
              </div>
            </a>
          </article>`
    )
    .join('\n');

  return `${renderHead({
    lang,
    title: post.metaTitle,
    description: post.description,
    canonical,
    hreflangs,
    ogType: 'article',
    ogImage,
    rootPrefix,
    rssUrl,
    jsonLdScripts,
  })}
  <body>
${renderHeader({ lang, homeHref, blogHref, isIndex: false })}
    <main class="wrap article-shell">
      <div class="article-head">
        <nav class="breadcrumbs" aria-label="Breadcrumb">
          <a href="${homeHref}">${escapeHtml(ui.crumbHome)}</a>
          <span class="sep" aria-hidden="true">/</span>
          <a href="${blogHref}">${escapeHtml(ui.crumbBlog)}</a>
          <span class="sep" aria-hidden="true">/</span>
          <span aria-current="page">${escapeHtml(post.category)}</span>
        </nav>
        <div class="post-meta">
          <span class="cat">${escapeHtml(post.category)}</span>
          <span class="meta-dot" aria-hidden="true"></span>
          <time datetime="${escapeHtml(post.publishedAt)}">${escapeHtml(formatDate(post.publishedAt, lang))}</time>
          <span class="meta-dot" aria-hidden="true"></span>
          <span>${post.readingTime} ${escapeHtml(ui.readMin)}</span>
        </div>
        <h1>${escapeHtml(post.title)}</h1>
        <div class="tags-row">
          ${post.tags.map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('')}
        </div>
      </div>

      <div class="article-grid">
        <article class="article-main">
          <section class="tldr-box" aria-label="TL;DR">
            <div class="tldr-label">${escapeHtml(ui.tldrLabel)}</div>
            <p>${escapeHtml(post.tldr)}</p>
          </section>

          ${
            post.toc.length > 0
              ? `<details class="toc-mobile">
            <summary>${escapeHtml(ui.tocTitle)}</summary>
            <ul class="toc-list">
              ${tocItemsHtml}
            </ul>
          </details>`
              : ''
          }

          <div class="prose">
${post.html}
          </div>

          ${
            post.faq.length > 0
              ? `<section class="faq-section" id="faq">
            <h2>${escapeHtml(ui.faqTitle)}</h2>
            <div class="faq-list">
${faqHtml}
            </div>
          </section>`
              : ''
          }

          <section class="author-card" aria-label="Author">
            <div class="author-kicker">${escapeHtml(ui.authorKicker)}</div>
            <h2 class="author-name">${escapeHtml(post.author)}</h2>
            <p class="author-role">${escapeHtml(post.authorRole)}</p>
            <p class="author-bio">${escapeHtml(ui.authorBio)}</p>
            <div class="author-links">
              <a href="${TG_URL}" target="_blank" rel="noopener noreferrer">${escapeHtml(ui.authorTg)}</a>
              <a href="${homeHref}#work">${escapeHtml(ui.authorAllWork)}</a>
            </div>
          </section>
        </article>

        <aside class="article-aside">
          ${
            post.toc.length > 0
              ? `<div class="aside-card">
            <div class="aside-title">${escapeHtml(ui.tocTitle)}</div>
            <ul class="toc-list">
              ${tocItemsHtml}
            </ul>
          </div>`
              : ''
          }
          <div class="aside-card">
            <div class="aside-title">${escapeHtml(ui.asideAuditTitle)}</div>
            <p style="margin: 0 0 14px; font-size: 14px; color: var(--ink-soft); line-height: 1.55;">${escapeHtml(ui.asideAuditText)}</p>
            <a href="${homeHref}#demo-audit" class="pill-btn pill-btn-accent" style="width: 100%;">${escapeHtml(ui.asideAuditBtn)}</a>
          </div>
        </aside>
      </div>

      <section class="cta-panel">
        <p class="eyebrow" style="color: var(--accent-on-dark);"><span class="eyebrow-dot" style="background: var(--accent-on-dark);" aria-hidden="true"></span><span>${escapeHtml(ui.ctaEyebrow)}</span></p>
        <h2>${escapeHtml(post.ctaTitle)}</h2>
        <p>${escapeHtml(post.ctaText)}</p>
        <div class="cta-actions">
          <a href="${TG_URL}" target="_blank" rel="noopener noreferrer" class="pill-btn pill-btn-light">${escapeHtml(ui.ctaPrimary)}</a>
          <a href="${ui.demoBotUrl}" target="_blank" rel="noopener noreferrer" class="pill-btn pill-btn-accent">${escapeHtml(ui.ctaSecondary)}</a>
          <a href="${homeHref}#demo-audit" class="pill-btn pill-btn-outline-dark">${escapeHtml(ui.ctaHomeAudit)}</a>
        </div>
      </section>

      ${
        relatedPosts.length > 0
          ? `<section class="related-section">
        <p class="eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span><span>${escapeHtml(ui.relatedEyebrow)}</span></p>
        <h2>${escapeHtml(ui.relatedTitle)}</h2>
        <div class="studio-board studio-board-2">
          <span class="cross cross-tr" aria-hidden="true">+</span>
          <span class="cross cross-bl" aria-hidden="true">+</span>
          <span class="cross cross-br" aria-hidden="true">+</span>
${relatedHtml}
        </div>
      </section>`
          : ''
      }
    </main>
${renderFooter({ lang, homeHref, blogHref })}
  </body>
</html>
`;
}

const privacyAlternates = [
  { lang: 'ru', href: `${RU_ORIGIN}/privacy/` },
  { lang: 'en', href: `${EN_ORIGIN}/privacy/` },
  { lang: 'x-default', href: `${EN_ORIGIN}/privacy/` },
];

function emitPrivacy(targetDir, lang, standaloneEn = false) {
  const en = lang === 'en';
  const copy = CONTENT[lang];
  const { title, effective, region, intro, sections } = privacyCopy(lang, standaloneEn);
  const origin = en ? EN_ORIGIN : RU_ORIGIN;
  const canonical = `${origin}/privacy/`;
  const homeHref = en && !standaloneEn ? '/en/' : '/';
  const blogHref = homeHref + 'blog/';
  const head = renderHead({
    lang, title: title + ' | TMV Labs', description: intro, canonical, hreflangs: privacyAlternates,
    ogType: 'website', ogImage: `${origin}/assets/shots/${en ? 'en/' : ''}tmvhub.jpg`,
    rootPrefix: '', rssUrl: origin + '/rss.xml',
    jsonLdScripts: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: canonical, inLanguage: lang }],
  });
  const html = withAnalytics(`${head}
  <body class="privacy-page">
${renderHeader({ lang, homeHref, blogHref, isIndex: true, privacy: true })}
    <main class="wrap policy prose">
      <a class="policy-home" href="${homeHref}">${en ? 'Back to TMV Labs' : 'На главную TMV Labs'}</a>
      <h1>${title}</h1>
      <p class="policy-meta">${escapeHtml(effective)}</p>
      <p>${intro}</p>
      <h2>${en ? 'Data controller' : 'Оператор персональных данных'}</h2>
      <p>${copy.operator}, ${en ? 'TMV Labs studio' : 'студия TMV Labs'}.<br>${copy.registration}<br>${en ? 'Location' : 'Регион'}: ${escapeHtml(region)}.</p>
      <p><a href="${RU_ORIGIN}/">tmvlabs.ru</a> · <a href="${EN_ORIGIN}/">labs.tmvshot.app</a></p>
      ${sections.map(([heading, ...paragraphs]) => `<h2>${heading}</h2>
      ${paragraphs.map(text => `<p>${escapeHtml(text)}</p>`).join('\n      ')}`).join('\n      ')}
      <p><a href="mailto:${EMAIL}">${EMAIL}</a> · <a href="${TG_URL}">@cebbit</a></p>
    </main>
${renderFooter({ lang, homeHref, blogHref })}
  </body>
</html>`, standaloneEn);
  for (const file of ['privacy/index.html', 'privacy.html']) writeFileEnsure(path.join(targetDir, file), html);
}

function buildSitemapXml(lang, posts) {
  const origin = lang === 'ru' ? RU_ORIGIN : EN_ORIGIN;
  const latestDate = posts.map((p) => p.updatedAt).sort().slice(-1)[0] || '2026-12-07';
  const urls = [
    {
      loc: `${origin}/`,
      lastmod: latestDate,
      alternates: [
        { lang: 'ru', href: `${RU_ORIGIN}/` },
        { lang: 'en', href: `${EN_ORIGIN}/` },
        { lang: 'x-default', href: `${EN_ORIGIN}/` },
      ],
    },
    {
      loc: `${origin}/privacy/`,
      lastmod: PRIVACY_VERSION,
      alternates: privacyAlternates,
    },
    {
      loc: canonicalBlogIndexUrl(lang),
      lastmod: latestDate,
      alternates: [
        { lang: 'ru', href: canonicalBlogIndexUrl('ru') },
        { lang: 'en', href: canonicalBlogIndexUrl('en') },
        { lang: 'x-default', href: canonicalBlogIndexUrl('en') },
      ],
    },
    ...posts.map((post) => {
      const loc = canonicalArticleUrl(lang, post.slug);
      const alternates = [{ lang, href: loc }];
      if (post.altSlug) {
        const otherLang = lang === 'ru' ? 'en' : 'ru';
        const otherHref = canonicalArticleUrl(otherLang, post.altSlug);
        alternates.push({ lang: otherLang, href: otherHref });
        alternates.push({ lang: 'x-default', href: lang === 'en' ? loc : otherHref });
      } else {
        alternates.push({ lang: 'x-default', href: loc });
      }
      return { loc, lastmod: post.updatedAt, alternates };
    }),
  ];

  const entries = urls
    .map(
      (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
${u.alternates
  .map((a) => `    <xhtml:link rel="alternate" hreflang="${escapeXml(a.lang)}" href="${escapeXml(a.href)}" />`)
  .join('\n')}
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries}
</urlset>
`;
}

function buildRssXml(lang, posts) {
  const origin = lang === 'ru' ? RU_ORIGIN : EN_ORIGIN;
  const ui = uiStrings(lang);
  const feedUrl = `${origin}/rss.xml`;
  const blogUrl = canonicalBlogIndexUrl(lang);
  const items = posts
    .map((post) => {
      const link = canonicalArticleUrl(lang, post.slug);
      const pubDate = new Date(`${post.publishedAt}T09:00:00Z`).toUTCString();
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <description>${escapeXml(post.tldr)}</description>
      <category>${escapeXml(post.category)}</category>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(ui.rssTitle)}</title>
    <link>${escapeXml(blogUrl)}</link>
    <description>${escapeXml(ui.blogMetaDesc)}</description>
    <language>${lang === 'ru' ? 'ru-ru' : 'en-us'}</language>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

function buildRobotsTxt(origin) {
  return `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`;
}

function buildLlmsTxt(lang, articles) {
  if (lang === 'ru') {
    const ruList = articles.ru
      .map((p) => `- [${p.title}](${canonicalArticleUrl('ru', p.slug)}): ${p.tldr}`)
      .join('\n');
    const enList = articles.en
      .map((p) => `- [${p.title}](${canonicalArticleUrl('en', p.slug)}): ${p.tldr}`)
      .join('\n');
    return `# TMV Labs

> Продуктовая студия Максима Тищенко (основатель магазина и сервиса ПроГаджет, 21 год в технике). Сайты, ИИ-боты 24/7, автопрайсы и свои CRM для бизнеса.

## Основные страницы
- [Главная RU](${RU_ORIGIN}/): кейсы, 11 форматов ИИ-ботов, демо-аудит за 30 секунд, цены и форма заявки.
- [Блог RU](${RU_ORIGIN}/blog/): практические разборы систем из живого бизнеса.
- [Международная версия EN](${EN_ORIGIN}/): англоязычный сайт TMV Labs.
- [Демо-бот в Telegram](${DEMO_BOT_RU}): интерактивный подбор автоматизации за 30 секунд.

## Рабочие системы в бою
- TMV Hub: своя CRM для сервисного центра (приёмка, статусы ремонта, склад запчастей, касса и прибыль, проверка статуса по номеру заказа).
- ИИ-бот для Авито 24/7 и Автопрайс ПроГаджет: обновление витрины 3 раза в день и ответы клиентам ночью за секунды со сверкой цен и заявкой в Telegram.
- Valyx: аналитика чистой прибыли для продавцов Wildberries.
- Content Hub: согласование роликов в Telegram и автопубликация в 5 площадок.

## Статьи блога (RU)
${ruList}

## English Articles
${enList}

## Контакты
- Telegram: ${TG_URL} (@cebbit)
- Email: ${EMAIL}
`;
  }

  const enList = articles.en
    .map((p) => `- [${p.title}](${canonicalArticleUrl('en', p.slug)}): ${p.tldr}`)
    .join('\n');
  const ruList = articles.ru
    .map((p) => `- [${p.slug}](${canonicalArticleUrl('ru', p.slug)})`)
    .join('\n');
  return `# TMV Labs

> Operator-led product studio founded by Maxim Tishchenko (21 years in consumer tech, owner of ProGadget retail and repair business). Websites, 24/7 AI sales agents, supplier price sync, and custom operations CRMs.

## Core Pages
- [Home EN](${EN_ORIGIN}/): selected production work, 11 automation formats, 30-second demo audit, fixed upfront pricing, and inquiry form.
- [Blog EN](${EN_ORIGIN}/blog/): practical engineering notes on AI agents and custom CRMs.
- [Russian Site](${RU_ORIGIN}/): Russian-language version of TMV Labs.
- [Telegram Demo Audit Bot](${DEMO_BOT_EN}): 30-second interactive automation scope quiz.

## Production Systems
- TMV Hub: custom repair shop operations CRM (intake, repair stages, spare parts inventory, live cashflow, self-serve order status lookup).
- 24/7 Classifieds AI Agent & Price Sync: updates storefront pricing 3x daily from supplier feeds, answers buyer questions in seconds overnight, routes clean leads to Telegram.
- Valyx Analytics: net profit diagnostics per SKU for marketplace sellers.
- Content Hub: one-tap Telegram approval and scheduled publishing across 5 channels.

## Blog Articles (EN)
${enList}

## Russian Articles
${ruList}

## Contact
- Telegram: ${TG_URL} (@cebbit)
- Email: ${EMAIL}
`;
}

function writeFileEnsure(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function copyFilteredAssets(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyFilteredAssets(srcPath, dstPath);
    } else {
      if (srcDir.endsWith(path.join('assets', 'videos')) && (RU_ONLY_VIDEOS.has(entry.name) || entry.name.startsWith('ru-'))) {
        continue;
      }
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function emitBlogTree({ targetDir, lang, posts, rootPrefixForIndex, rootPrefixForArticle }) {
  const standaloneEn = targetDir === path.join(DIST_EN_DIR, 'blog');
  writeFileEnsure(
    path.join(targetDir, 'index.html'),
    withAnalytics(renderBlogIndexPage({ lang, posts, rootPrefix: rootPrefixForIndex }), standaloneEn)
  );
  for (const post of posts) {
    const related = posts.filter((p) => p.slug !== post.slug).slice(0, 2);
    writeFileEnsure(
      path.join(targetDir, post.slug, 'index.html'),
      withAnalytics(renderArticlePage({ lang, post, relatedPosts: related, rootPrefix: rootPrefixForArticle }), standaloneEn)
    );
  }
}

function buildDistEnIndexHtml(rawEnHtml) {
  let html = rawEnHtml;
  html = html.replace('data-base-prefix=".."', 'data-base-prefix="."');
  html = html.replace(/(href|src)="\.\.\//g, '$1="./');
  html = html.replace(/https:\/\/tmvlabs\.ru\/en\//g, `${EN_ORIGIN}/`);
  html = html.replace(/https:\/\/tmvlabs\.ru\/assets\/shots\/en\//g, `${EN_ORIGIN}/assets/shots/en/`);
  return html;
}

function runIndexOnly(articles) {
  const payload = {
    generatedAt: new Date().toISOString().slice(0, 10),
    ru: articles.ru.map((p) => ({
      slug: p.slug,
      altSlug: p.altSlug,
      title: p.title,
      tldr: p.tldr,
      description: p.description,
      category: p.category,
      tags: p.tags,
      publishedAt: p.publishedAt,
      readingTime: p.readingTime,
      author: p.author,
    })),
    en: articles.en.map((p) => ({
      slug: p.slug,
      altSlug: p.altSlug,
      title: p.title,
      tldr: p.tldr,
      description: p.description,
      category: p.category,
      tags: p.tags,
      publishedAt: p.publishedAt,
      readingTime: p.readingTime,
      author: p.author,
    })),
  };
  writeFileEnsure(INDEX_OUT, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`[build-blog] wrote ${INDEX_OUT} (${payload.ru.length} RU, ${payload.en.length} EN)`);
}

async function runEmitDist(articles) {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html')) || !fs.existsSync(path.join(DIST_DIR, 'en', 'index.html'))) {
    throw new Error('Vite build output missing in dist/. Run vite build before --emit-dist.');
  }

  const blogCss = buildBlogCss();

  writeFileEnsure(path.join(DIST_DIR, 'yandex_782f4a20fd85fde7.html'),
    '<html><head><meta http-equiv="Content-Type" content="text/html; charset=UTF-8"></head><body>Verification: 782f4a20fd85fde7</body></html>');
  const google = 'googlee9a8409fe8cb08ff.html';
  writeFileEnsure(path.join(DIST_DIR, google), `google-site-verification: ${google}`);

  emitPrivacy(DIST_DIR, 'ru');
  emitPrivacy(path.join(DIST_DIR, 'en'), 'en');
  // 1. Emit into dist/ (tmvlabs.ru + /en/ mirror)
  writeFileEnsure(path.join(DIST_DIR, 'blog.css'), blogCss);
  emitBlogTree({
    targetDir: path.join(DIST_DIR, 'blog'),
    lang: 'ru',
    posts: articles.ru,
    rootPrefixForIndex: '..',
    rootPrefixForArticle: '../..',
  });
  emitBlogTree({
    targetDir: path.join(DIST_DIR, 'en', 'blog'),
    lang: 'en',
    posts: articles.en,
    rootPrefixForIndex: '../..',
    rootPrefixForArticle: '../../..',
  });
  writeFileEnsure(path.join(DIST_DIR, 'robots.txt'), buildRobotsTxt(RU_ORIGIN));
  writeFileEnsure(path.join(DIST_DIR, 'sitemap.xml'), buildSitemapXml('ru', articles.ru));
  writeFileEnsure(path.join(DIST_DIR, 'rss.xml'), buildRssXml('ru', articles.ru));
  writeFileEnsure(path.join(DIST_DIR, 'llms.txt'), buildLlmsTxt('ru', articles));

  // 2. Emit standalone dist-en/ bundle for https://labs.tmvshot.app/
  const { build } = await import('vite');
  await build({ mode: 'standalone-en' });

  const staticRootFiles = [
    'apple-touch-icon.png',
    'favicon-16x16.png',
    'favicon-32x32.png',
    'favicon.ico',
    'favicon.svg',
    'icon-192.png',
    'icon-512.png',
    'site.webmanifest',
    google,
  ];
  for (const name of staticRootFiles) {
    const src = path.join(DIST_DIR, name);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(DIST_EN_DIR, name));
    }
  }

  copyFilteredAssets(path.join(SITE_DIR, 'public', 'assets'), path.join(DIST_EN_DIR, 'assets'));

  const enEntry = path.join(DIST_EN_DIR, 'en', 'index.html');
  const enDistHtml = fs.readFileSync(enEntry, 'utf8');
  fs.unlinkSync(enEntry);
  fs.rmdirSync(path.dirname(enEntry));
  writeFileEnsure(path.join(DIST_EN_DIR, 'index.html'), buildDistEnIndexHtml(enDistHtml));
  emitPrivacy(DIST_EN_DIR, 'en', true);
  writeFileEnsure(path.join(DIST_EN_DIR, 'blog.css'), blogCss);
  emitBlogTree({
    targetDir: path.join(DIST_EN_DIR, 'blog'),
    lang: 'en',
    posts: articles.en,
    rootPrefixForIndex: '..',
    rootPrefixForArticle: '../..',
  });
  writeFileEnsure(path.join(DIST_EN_DIR, 'robots.txt'), buildRobotsTxt(EN_ORIGIN));
  writeFileEnsure(path.join(DIST_EN_DIR, 'sitemap.xml'), buildSitemapXml('en', articles.en));
  writeFileEnsure(path.join(DIST_EN_DIR, 'rss.xml'), buildRssXml('en', articles.en));
  writeFileEnsure(path.join(DIST_EN_DIR, 'llms.txt'), buildLlmsTxt('en', articles));

  console.log(`[build-blog] emitted dist/ (${articles.ru.length} RU + ${articles.en.length} EN mirror) and dist-en/ (${articles.en.length} EN)`);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const articles = loadArticles();

  if (args.has('--index-only')) {
    runIndexOnly(articles);
    return;
  }
  if (args.has('--emit-dist')) {
    await runEmitDist(articles);
    return;
  }

  runIndexOnly(articles);
  await runEmitDist(articles);
}

await main();
