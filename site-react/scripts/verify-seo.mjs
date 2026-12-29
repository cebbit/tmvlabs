#!/usr/bin/env node
import fs from 'node:fs';
import { isUtf8 } from 'node:buffer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_DIR = path.resolve(__dirname, '..');
const REPO_DIR = path.resolve(SITE_DIR, '..');

function parseArgs(argv) {
  const opts = {
    distDir: path.join(SITE_DIR, 'dist'),
    distEnDir: path.join(SITE_DIR, 'dist-en'),
  };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--dist-dir' && argv[i + 1]) {
      opts.distDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--dist-en-dir' && argv[i + 1]) {
      opts.distEnDir = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return opts;
}

const OPTS = parseArgs(process.argv.slice(2));
const DIST_DIR = OPTS.distDir;
const DIST_EN_DIR = OPTS.distEnDir;
const CONTENT_BLOG_DIR = path.join(REPO_DIR, 'content', 'blog');
const SRC_DIR = path.join(SITE_DIR, 'src');
const BLOG_INDEX_JSON = path.join(SRC_DIR, 'data', 'blogIndex.json');

const RU_ORIGIN = 'https://tmvlabs.ru';
const EN_ORIGIN = 'https://labs.tmvshot.app';

const errors = [];
const stats = {
  emDashFilesChecked: 0,
  htmlFilesChecked: 0,
  jsonLdBlocksChecked: 0,
  canonicalPagesChecked: 0,
  hreflangPairsChecked: 0,
  internalLinksChecked: 0,
  anchorLinksChecked: 0,
  ogImagesChecked: 0,
  keyAssetsChecked: 0,
  metaFilesChecked: 0,
};

function fail(scope, msg) {
  errors.push(`[${scope}] ${msg}`);
}

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop();
    const entries = fs.readdirSync(cur, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (!exts || exts.has(path.extname(entry.name).toLowerCase())) {
        out.push(full);
      }
    }
  }
  return out.sort();
}

function relFromRepo(filePath) {
  return path.relative(REPO_DIR, filePath);
}

function checkNoEmDash() {
  const targets = [
    ...walkFiles(CONTENT_BLOG_DIR, new Set(['.md'])),
    ...walkFiles(SRC_DIR, new Set(['.js', '.jsx', '.css', '.json', '.html'])),
    path.join(SITE_DIR, 'index.html'),
    path.join(SITE_DIR, 'en', 'index.html'),
    path.join(REPO_DIR, 'docs', 'SEO-BLOG-WORKFLOW.md'),
    ...walkFiles(DIST_DIR, new Set(['.html', '.xml', '.txt', '.css'])),
    ...walkFiles(DIST_EN_DIR, new Set(['.html', '.xml', '.txt', '.css'])),
  ].filter((p) => fs.existsSync(p));

  const seen = new Set();
  for (const filePath of targets) {
    if (seen.has(filePath)) continue;
    seen.add(filePath);
    stats.emDashFilesChecked += 1;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (raw.includes('\u2014')) {
      const lines = raw.split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (line.includes('\u2014')) {
          fail('em-dash', `U+2014 found in ${relFromRepo(filePath)}:${idx + 1}`);
        }
      });
    }
  }
}

function parseAttributes(tagStr) {
  const attrs = {};
  const attrRe = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = attrRe.exec(tagStr)) !== null) {
    attrs[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3];
  }
  return attrs;
}

function extractLinkTags(html) {
  const links = [];
  const re = /<link\b[^>]*>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    links.push(parseAttributes(m[0]));
  }
  return links;
}

function extractMetaTags(html) {
  const metas = [];
  const re = /<meta\b[^>]*>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    metas.push(parseAttributes(m[0]));
  }
  return metas;
}

function extractJsonLd(html, label) {
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const parsed = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    stats.jsonLdBlocksChecked += 1;
    const raw = m[1].trim();
    try {
      const obj = JSON.parse(raw);
      if (obj['@context'] !== 'https://schema.org') {
        fail('json-ld', `${label}: unexpected @context "${obj['@context']}"`);
      }
      parsed.push(obj);
    } catch (err) {
      fail('json-ld', `${label}: invalid JSON-LD (${err.message})`);
    }
  }
  return parsed;
}

function collectSchemaNodes(blocks) {
  const nodes = [];
  for (const b of blocks) {
    if (Array.isArray(b['@graph'])) {
      for (const n of b['@graph']) nodes.push(n);
    } else {
      nodes.push(b);
    }
  }
  return nodes;
}

function classifyHtmlPage(bundleName, relPath) {
  const policy = /^(en\/)?privacy(?:\/index)?\.html$/.exec(relPath);
  if (policy && (!policy[1] || bundleName === 'dist')) {
    return { kind: 'privacy', lang: policy[1] || bundleName === 'dist-en' ? 'en' : 'ru',
      mirror: Boolean(policy[1]), alias: relPath.endsWith('privacy.html') };
  }
  if (bundleName === 'dist') {
    if (relPath === 'index.html') return { kind: 'home', lang: 'ru', mirror: false };
    if (relPath === 'en/index.html') return { kind: 'home', lang: 'en', mirror: true };
    if (relPath === 'blog/index.html') return { kind: 'blog-index', lang: 'ru', mirror: false };
    if (relPath === 'en/blog/index.html') return { kind: 'blog-index', lang: 'en', mirror: true };
    const ruArt = relPath.match(/^blog\/([a-z0-9-]+)\/index\.html$/);
    if (ruArt) return { kind: 'article', lang: 'ru', slug: ruArt[1], mirror: false };
    const enArt = relPath.match(/^en\/blog\/([a-z0-9-]+)\/index\.html$/);
    if (enArt) return { kind: 'article', lang: 'en', slug: enArt[1], mirror: true };
  } else {
    if (relPath === 'index.html') return { kind: 'home', lang: 'en', mirror: false };
    if (relPath === 'blog/index.html') return { kind: 'blog-index', lang: 'en', mirror: false };
    const enArt = relPath.match(/^blog\/([a-z0-9-]+)\/index\.html$/);
    if (enArt) return { kind: 'article', lang: 'en', slug: enArt[1], mirror: false };
  }
  return { kind: 'other', lang: 'unknown', mirror: false };
}

function expectedCanonical(info) {
  if (info.kind === 'privacy') return `${info.lang === 'ru' ? RU_ORIGIN : EN_ORIGIN}/privacy/`;
  if (info.kind === 'home') return info.lang === 'ru' ? `${RU_ORIGIN}/` : `${EN_ORIGIN}/`;
  if (info.kind === 'blog-index') return info.lang === 'ru' ? `${RU_ORIGIN}/blog/` : `${EN_ORIGIN}/blog/`;
  if (info.kind === 'article') {
    return info.lang === 'ru' ? `${RU_ORIGIN}/blog/${info.slug}/` : `${EN_ORIGIN}/blog/${info.slug}/`;
  }
  return null;
}

function extractElementIds(html) {
  const ids = new Set();
  const re = /\bid\s*=\s*(?:"([^"]+)"|'([^']+)')/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    ids.add(m[1] !== undefined ? m[1] : m[2]);
  }
  return ids;
}

const googleFile = 'googlee9a8409fe8cb08ff.html';
const yandexFile = 'yandex_782f4a20fd85fde7.html';

function checkBundleContents(bundleName, bundleDir) {
  const en = bundleName === 'dist-en';
  const expected = new Map([[googleFile, 'google-site-verification: googlee9a8409fe8cb08ff.html']]);
  if (!en) {
    expected.set(yandexFile, '<html><head><meta http-equiv="Content-Type" content="text/html; charset=UTF-8"></head><body>Verification: 782f4a20fd85fde7</body></html>');
  }
  for (const [name, content] of expected) {
    const file = path.join(bundleDir, name);
    if (!fs.existsSync(file) || !fs.readFileSync(file).equals(Buffer.from(content))) {
      fail('verification', `${bundleName}/${name}: missing or incorrect bytes`);
    }
  }

  const forbidden = en ? ['115068171', 'mc.yandex.ru', yandexFile] : ['G-1N39KVF7VY', 'googletagmanager.com'];
  for (const file of walkFiles(bundleDir)) {
    const rel = path.relative(bundleDir, file);
    const bytes = fs.readFileSync(file);
    for (const token of forbidden) {
      if (rel.includes(token) || bytes.includes(token)) fail('analytics', `${bundleName}/${rel}: forbidden ${token}`);
    }
    if (!en) continue;
    if (rel.split(path.sep).some(part => /^ru-/i.test(part))) fail('assets', `RU asset in dist-en/${rel}`);
    if (/\p{Script=Cyrillic}/u.test(rel) || (isUtf8(bytes) && /\p{Script=Cyrillic}/u.test(bytes.toString()))) {
      fail('locale', `Cyrillic in dist-en/${rel}`);
    }
  }
  return expected;
}

function checkBundleHtml(bundleName, bundleDir) {
  if (!fs.existsSync(bundleDir)) {
    fail('bundle', `Missing bundle directory: ${bundleDir}`);
    return { canonicalMap: new Map(), articleSlugs: { ru: [], en: [] } };
  }
  const verification = checkBundleContents(bundleName, bundleDir);
  const htmlFiles = walkFiles(bundleDir, new Set(['.html']))
    .filter(file => !verification.has(path.relative(bundleDir, file)));
  if (htmlFiles.length === 0) {
    fail('bundle', `No HTML files found in ${bundleName}`);
  }

  const canonicalMap = new Map();
  const articleSlugs = { ru: [], en: [] };

  for (const filePath of htmlFiles) {
    stats.htmlFilesChecked += 1;
    const relPath = path.relative(bundleDir, filePath).split(path.sep).join('/');
    const label = `${bundleName}/${relPath}`;
    const html = fs.readFileSync(filePath, 'utf8');
    const info = classifyHtmlPage(bundleName, relPath);
    if (info.kind === 'other') fail('page', `${label}: unexpected page`);
    const policyHref = info.mirror ? '/en/privacy/' : '/privacy/';
    if (!html.includes(`href="${policyHref}"`)) fail('link', `${label}: missing ${policyHref}`);
    if (/<script[^>]+src=["'][^"']*(mc\.yandex\.ru|googletagmanager\.com)/i.test(html)) {
      fail('analytics', `${label}: analytics script loads before consent`);
    }
    if (info.kind !== 'home' && !/<footer[\s\S]*?href="[^"]*privacy\/"[\s\S]*?data-cookie-settings[\s\S]*?<\/footer>/.test(html)) {
      fail('privacy', `${label}: incomplete footer`);
    }
    const required = bundleName === 'dist'
      ? ['https://mc.yandex.ru/metrika/tag.js?id=115068171', "ym(115068171, 'init',", "ym(115068171, 'reachGoal', name)"]
      : ['https://www.googletagmanager.com/gtag/js?id=G-1N39KVF7VY', "gtag('config', 'G-1N39KVF7VY')", "gtag('event', name)"];
    for (const marker of [...required, 'tmvlabs_cookie_consent_v1', "enabled = value === 'allow'", 'if (enabled) start()', "addEventListener('click'", "reachGoal('demo_bot')", "reachGoal('telegram')"]) {
      if (!html.includes(marker)) fail('analytics', `${label}: missing ${marker}`);
    }

    if (info.kind === 'article') {
      articleSlugs[info.lang].push(info.slug);
    }

    // 1. JSON-LD
    const ldBlocks = extractJsonLd(html, label);
    const ldNodes = collectSchemaNodes(ldBlocks);
    const ldTypes = new Set(ldNodes.map((n) => n && n['@type']).filter(Boolean));

    if (info.kind === 'privacy') {
      if (!ldTypes.has('WebPage')) fail('json-ld', `${label}: missing WebPage`);
    } else if (info.kind === 'home') {
      for (const reqType of ['Organization', 'WebSite']) {
        if (!ldTypes.has(reqType)) fail('json-ld', `${label}: missing required @type ${reqType}`);
      }
    } else if (info.kind === 'blog-index') {
      for (const reqType of ['CollectionPage', 'BreadcrumbList']) {
        if (!ldTypes.has(reqType)) fail('json-ld', `${label}: missing required @type ${reqType}`);
      }
    } else if (info.kind === 'article') {
      for (const reqType of ['Article', 'BreadcrumbList', 'FAQPage']) {
        if (!ldTypes.has(reqType)) fail('json-ld', `${label}: missing required @type ${reqType}`);
      }
      const faqNode = ldNodes.find((n) => n && n['@type'] === 'FAQPage');
      if (faqNode) {
        const items = faqNode.mainEntity;
        if (!Array.isArray(items) || items.length === 0) {
          fail('json-ld', `${label}: FAQPage.mainEntity must contain at least 1 Question`);
        } else {
          for (const q of items) {
            if (q['@type'] !== 'Question' || !q.name || !q.acceptedAnswer || !q.acceptedAnswer.text) {
              fail('json-ld', `${label}: invalid FAQPage Question entry`);
            }
          }
        }
      }
    }

    // 2. Canonical & hreflang
    const linkTags = extractLinkTags(html);
    const canonicals = linkTags.filter((l) => l.rel === 'canonical');
    if (canonicals.length !== 1) {
      fail('canonical', `${label}: expected 1 canonical link, found ${canonicals.length}`);
    } else {
      stats.canonicalPagesChecked += 1;
      const gotCanonical = canonicals[0].href;
      const expCanonical = expectedCanonical(info);
      if (expCanonical && gotCanonical !== expCanonical) {
        fail('canonical', `${label}: canonical "${gotCanonical}" !== expected "${expCanonical}"`);
      }

      const hreflangMap = {};
      for (const l of linkTags) {
        if (l.rel === 'alternate' && l.hreflang) {
          if (hreflangMap[l.hreflang]) {
            fail('hreflang', `${label}: duplicate hreflang="${l.hreflang}"`);
          }
          hreflangMap[l.hreflang] = l.href;
        }
      }

      if (info.kind === 'home') {
        const exp = { ru: `${RU_ORIGIN}/`, en: `${EN_ORIGIN}/`, 'x-default': `${EN_ORIGIN}/` };
        for (const [k, v] of Object.entries(exp)) {
          if (hreflangMap[k] !== v) {
            fail('hreflang', `${label}: hreflang="${k}" is "${hreflangMap[k] || ''}", expected "${v}"`);
          }
        }
      } else if (info.kind === 'blog-index' || info.kind === 'privacy') {
        const section = info.kind === 'privacy' ? 'privacy' : 'blog';
        const exp = { ru: `${RU_ORIGIN}/${section}/`, en: `${EN_ORIGIN}/${section}/`, 'x-default': `${EN_ORIGIN}/${section}/` };
        for (const [k, v] of Object.entries(exp)) {
          if (hreflangMap[k] !== v) {
            fail('hreflang', `${label}: hreflang="${k}" is "${hreflangMap[k] || ''}", expected "${v}"`);
          }
        }
      } else if (info.kind === 'article') {
        if (hreflangMap[info.lang] !== gotCanonical) {
          fail('hreflang', `${label}: self hreflang="${info.lang}" ("${hreflangMap[info.lang] || ''}") !== canonical "${gotCanonical}"`);
        }
        if (!hreflangMap['x-default']) {
          fail('hreflang', `${label}: missing x-default hreflang`);
        }
        if (hreflangMap.en && hreflangMap['x-default'] !== hreflangMap.en) {
          fail('hreflang', `${label}: x-default "${hreflangMap['x-default']}" should match en "${hreflangMap.en}"`);
        }
      }

      if (!info.alias) {
        const key = info.mirror ? `mirror:${gotCanonical}` : gotCanonical;
        canonicalMap.set(key, { label, info, hreflangMap });
      }
    }

    // 3. dist-en/index.html strict isolation checks
    if (bundleName === 'dist-en' && relPath === 'index.html') {
      if (!html.includes('data-base-prefix="."')) {
        fail('dist-en', `dist-en/index.html missing data-base-prefix="."`);
      }
      if (/(?:href|src)\s*=\s*["']\.\.\//.test(html)) {
        fail('dist-en', `dist-en/index.html still contains "../" in href/src`);
      }
      if (html.includes('https://tmvlabs.ru/en/')) {
        fail('dist-en', `dist-en/index.html still contains non-canonical "https://tmvlabs.ru/en/"`);
      }
    }

    // 4. og:image local file check
    const metas = extractMetaTags(html);
    for (const meta of metas) {
      if (meta.property === 'og:image' && meta.content) {
        stats.ogImagesChecked += 1;
        const ogUrl = meta.content;
        if (ogUrl.startsWith(`${RU_ORIGIN}/`)) {
          const p = path.join(DIST_DIR, ogUrl.slice(RU_ORIGIN.length + 1));
          if (!fs.existsSync(p)) fail('og-image', `${label}: og:image missing in dist/: ${ogUrl}`);
        } else if (ogUrl.startsWith(`${EN_ORIGIN}/`)) {
          const p = path.join(DIST_EN_DIR, ogUrl.slice(EN_ORIGIN.length + 1));
          if (!fs.existsSync(p)) fail('og-image', `${label}: og:image missing in dist-en/: ${ogUrl}`);
        }
      }
    }

    // 5. Internal links & assets in HTML
    const idsOnPage = extractElementIds(html);
    const tagRe = /<(a|link|script|img|video|source)\b[^>]*>/gi;
    let tm;
    while ((tm = tagRe.exec(html)) !== null) {
      const tagName = tm[1].toLowerCase();
      const attrs = parseAttributes(tm[0]);
      if (tagName === 'link' && (attrs.rel === 'canonical' || attrs.rel === 'alternate' || attrs.rel === 'preconnect')) {
        continue;
      }

      const refAttrs = [];
      if (attrs.href !== undefined) refAttrs.push(['href', attrs.href]);
      if (attrs.src !== undefined) refAttrs.push(['src', attrs.src]);
      if (attrs.poster !== undefined) refAttrs.push(['poster', attrs.poster]);

      for (const [attrName, rawVal] of refAttrs) {
        const val = rawVal.trim();
        if (!val) continue;
        if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(val)) continue;

        if (val.startsWith('#')) {
          const targetId = val.slice(1);
          if (info.kind === 'article' || info.kind === 'blog-index' || info.kind === 'privacy') {
            stats.anchorLinksChecked += 1;
            if (targetId && !idsOnPage.has(targetId)) {
              fail('anchor', `${label}: broken same-page anchor "#${targetId}"`);
            }
          }
          continue;
        }

        stats.internalLinksChecked += 1;
        const cleanPath = val.split('#')[0].split('?')[0];
        if (!cleanPath) continue;

        const baseDir = cleanPath.startsWith('/') ? bundleDir : path.dirname(filePath);
        const relTarget = cleanPath.startsWith('/') ? cleanPath.slice(1) : cleanPath;
        let resolved = path.resolve(baseDir, relTarget);
        const insideRel = path.relative(bundleDir, resolved);
        if (insideRel.startsWith('..') || path.isAbsolute(insideRel)) {
          fail('link', `${label}: ${tagName}[${attrName}]="${val}" escapes ${bundleName}/ root`);
          continue;
        }

        if (cleanPath.endsWith('/') || (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory())) {
          resolved = path.join(resolved, 'index.html');
        }
        if (!fs.existsSync(resolved)) {
          fail('link', `${label}: broken ${tagName}[${attrName}]="${val}" -> missing ${path.relative(bundleDir, resolved)}`);
        }
      }
    }
  }

  return { canonicalMap, articleSlugs };
}

function checkReciprocalHreflang(distMap, distEnMap) {
  const primary = new Map();
  for (const [k, v] of distMap.entries()) {
    if (!k.startsWith('mirror:')) primary.set(k, v);
  }
  for (const [k, v] of distEnMap.entries()) {
    if (!k.startsWith('mirror:')) primary.set(k, v);
  }

  for (const [canonicalUrl, entry] of primary.entries()) {
    for (const [hl, targetUrl] of Object.entries(entry.hreflangMap)) {
      if (hl === 'x-default') continue;
      const target = primary.get(targetUrl);
      if (!target) {
        fail('hreflang', `${entry.label}: hreflang="${hl}" points to unknown canonical "${targetUrl}"`);
        continue;
      }
      stats.hreflangPairsChecked += 1;
      const backUrl = target.hreflangMap[entry.info.lang];
      if (backUrl !== canonicalUrl) {
        fail('hreflang', `Non-reciprocal hreflang: ${entry.label} (${entry.info.lang} -> ${hl} ${targetUrl}), backlink is "${backUrl || ''}" instead of "${canonicalUrl}"`);
      }
    }
  }

  // Verify dist/en/ mirror canonicals and hreflang match dist-en/
  for (const [k, mirrorEntry] of distMap.entries()) {
    if (!k.startsWith('mirror:')) continue;
    const canonicalUrl = k.slice('mirror:'.length);
    const enEntry = distEnMap.get(canonicalUrl);
    if (!enEntry) {
      fail('mirror', `${mirrorEntry.label}: canonical "${canonicalUrl}" not found in dist-en/`);
      continue;
    }
    if (JSON.stringify(mirrorEntry.hreflangMap) !== JSON.stringify(enEntry.hreflangMap)) {
      fail('mirror', `${mirrorEntry.label}: hreflang differs from ${enEntry.label}`);
    }
  }
}

function checkKeyAssetsAndBlogIndex(distSlugs, distEnSlugs) {
  const sharedRootAssets = [
    'blog.css', 'index.html', 'privacy/index.html', 'privacy.html',
    'favicon.ico',
    'favicon.svg',
    'favicon-16x16.png',
    'favicon-32x32.png',
    'apple-touch-icon.png',
    'icon-192.png',
    'icon-512.png',
    'site.webmanifest',
  ];

  const distRequired = [
    'en/index.html', 'en/privacy/index.html', 'en/privacy.html',
    ...sharedRootAssets,
    'assets/videos/ru-tmv-hub.mp4',
    'assets/videos/ru-valyx.mp4',
    'assets/videos/ru-ai-bot.mp4',
    'assets/shots/ai-sales-agent-ru.jpg',
    'assets/shots/tmvhub.jpg',
  ];
  for (const rel of distRequired) {
    stats.keyAssetsChecked += 1;
    const full = path.join(DIST_DIR, rel);
    if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
      fail('assets', `dist/${rel} missing or empty`);
    }
  }

  const distEnRequired = [
    ...sharedRootAssets,
    'assets/videos/en-tmv-hub.mp4',
    'assets/videos/en-valyx.mp4',
    'assets/videos/en-ai-bot.mp4',
    'assets/shots/en/tmvhub.jpg',
  ];
  for (const rel of distEnRequired) {
    stats.keyAssetsChecked += 1;
    const full = path.join(DIST_EN_DIR, rel);
    if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
      fail('assets', `dist-en/${rel} missing or empty`);
    }
  }

  const forbiddenInDistEn = [
    'assets/videos/ru-tmv-hub.mp4',
    'assets/videos/ru-valyx.mp4',
    'assets/videos/ru-ai-bot.mp4',
    'assets/videos/aksinya.mp4',
    'assets/videos/proservice.mp4',
  ];
  for (const rel of forbiddenInDistEn) {
    stats.keyAssetsChecked += 1;
    if (fs.existsSync(path.join(DIST_EN_DIR, rel))) {
      fail('assets', `dist-en/${rel} must not contain RU-only video`);
    }
  }

  // Verify webmanifest icon files
  for (const [bName, bDir] of [['dist', DIST_DIR], ['dist-en', DIST_EN_DIR]]) {
    const mfPath = path.join(bDir, 'site.webmanifest');
    if (fs.existsSync(mfPath)) {
      try {
        const mf = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
        for (const ic of mf.icons || []) {
          const icRel = String(ic.src || '').replace(/^\.?\//, '');
          if (icRel && !fs.existsSync(path.join(bDir, icRel))) {
            fail('assets', `${bName}/site.webmanifest references missing icon "${ic.src}"`);
          }
        }
      } catch (err) {
        fail('assets', `${bName}/site.webmanifest invalid JSON: ${err.message}`);
      }
    }
  }

  // Verify blogIndex.json matches built slugs
  if (!fs.existsSync(BLOG_INDEX_JSON)) {
    fail('blogIndex', `Missing ${relFromRepo(BLOG_INDEX_JSON)}`);
    return { ruSlugs: [], enSlugs: [] };
  }
  const idx = JSON.parse(fs.readFileSync(BLOG_INDEX_JSON, 'utf8'));
  const jsonRu = (idx.ru || []).map((p) => p.slug).sort();
  const jsonEn = (idx.en || []).map((p) => p.slug).sort();
  const builtDistRu = [...distSlugs.ru].sort();
  const builtDistEnMirror = [...distSlugs.en].sort();
  const builtDistEn = [...distEnSlugs.en].sort();

  const pairs = (idx.ru || []).filter(ru => idx.en?.some(en => en.slug === ru.altSlug && en.altSlug === ru.slug));
  if (pairs.length < 15) fail('blogIndex', `Expected at least 15 reciprocal pairs, found ${pairs.length}`);
  if (jsonRu.length === 0 || jsonEn.length === 0) {
    fail('blogIndex', `blogIndex.json must have RU (${jsonRu.length}) and EN (${jsonEn.length}) posts`);
  }
  if (JSON.stringify(jsonRu) !== JSON.stringify(builtDistRu)) {
    fail('blogIndex', `RU slugs mismatch: blogIndex=[${jsonRu}] vs dist/blog=[${builtDistRu}]`);
  }
  if (JSON.stringify(jsonEn) !== JSON.stringify(builtDistEn)) {
    fail('blogIndex', `EN slugs mismatch: blogIndex=[${jsonEn}] vs dist-en/blog=[${builtDistEn}]`);
  }
  if (JSON.stringify(jsonEn) !== JSON.stringify(builtDistEnMirror)) {
    fail('blogIndex', `EN mirror slugs mismatch: blogIndex=[${jsonEn}] vs dist/en/blog=[${builtDistEnMirror}]`);
  }

  return { ruSlugs: jsonRu, enSlugs: jsonEn };
}

function checkCrawlFiles(bundleName, bundleDir, origin, lang, ownSlugs, allSlugs) {
  // robots.txt
  const robotsPath = path.join(bundleDir, 'robots.txt');
  stats.metaFilesChecked += 1;
  if (!fs.existsSync(robotsPath)) {
    fail('robots', `${bundleName}/robots.txt missing`);
  } else {
    const robots = fs.readFileSync(robotsPath, 'utf8');
    if (!robots.includes(`Sitemap: ${origin}/sitemap.xml`)) {
      fail('robots', `${bundleName}/robots.txt missing "Sitemap: ${origin}/sitemap.xml"`);
    }
    if (!robots.includes('User-agent: *') || !robots.includes('Allow: /')) {
      fail('robots', `${bundleName}/robots.txt missing User-agent/Allow rules`);
    }
  }

  // sitemap.xml
  const sitemapPath = path.join(bundleDir, 'sitemap.xml');
  stats.metaFilesChecked += 1;
  if (!fs.existsSync(sitemapPath)) {
    fail('sitemap', `${bundleName}/sitemap.xml missing`);
  } else {
    const xml = fs.readFileSync(sitemapPath, 'utf8');
    if (!xml.includes('<urlset ') || !xml.includes('</urlset>')) {
      fail('sitemap', `${bundleName}/sitemap.xml invalid urlset wrapper`);
    }
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
    const expectedLocs = [
      `${origin}/`,
      `${origin}/blog/`,
      `${origin}/privacy/`,
      ...ownSlugs.map((s) => `${origin}/blog/${s}/`),
    ];
    for (const loc of locs) {
      if (!loc.startsWith(`${origin}/`)) {
        fail('sitemap', `${bundleName}/sitemap.xml contains foreign origin <loc>: ${loc}`);
      }
      if (bundleName === 'dist' && loc.startsWith(`${RU_ORIGIN}/en/`)) {
        fail('sitemap', `dist/sitemap.xml must not contain non-canonical /en/ URL: ${loc}`);
      }
      const rel = loc.slice(origin.length + 1);
      const localHtml = rel ? path.join(bundleDir, rel, 'index.html') : path.join(bundleDir, 'index.html');
      if (!fs.existsSync(localHtml)) {
        fail('sitemap', `${bundleName}/sitemap.xml <loc> "${loc}" has no local file ${path.relative(bundleDir, localHtml)}`);
      }
    }
    for (const exp of expectedLocs) {
      if (!locs.includes(exp)) {
        fail('sitemap', `${bundleName}/sitemap.xml missing expected <loc>: ${exp}`);
      }
    }
    if (locs.length !== expectedLocs.length) {
      fail('sitemap', `${bundleName}/sitemap.xml has ${locs.length} <loc> entries, expected ${expectedLocs.length}`);
    }
  }

  // rss.xml
  const rssPath = path.join(bundleDir, 'rss.xml');
  stats.metaFilesChecked += 1;
  if (!fs.existsSync(rssPath)) {
    fail('rss', `${bundleName}/rss.xml missing`);
  } else {
    const rss = fs.readFileSync(rssPath, 'utf8');
    if (!rss.includes('<rss ') || !rss.includes('<channel>') || !rss.includes('</rss>')) {
      fail('rss', `${bundleName}/rss.xml invalid RSS wrapper`);
    }
    if (!rss.includes(`href="${origin}/rss.xml"`)) {
      fail('rss', `${bundleName}/rss.xml missing atom:link self href="${origin}/rss.xml"`);
    }
    const itemLinks = [...rss.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?<\/item>/g)].map((m) => m[1].trim());
    for (const slug of ownSlugs) {
      const exp = `${origin}/blog/${slug}/`;
      if (!itemLinks.includes(exp)) {
        fail('rss', `${bundleName}/rss.xml missing <item> for ${exp}`);
      }
    }
    if (itemLinks.length !== ownSlugs.length) {
      fail('rss', `${bundleName}/rss.xml has ${itemLinks.length} items, expected ${ownSlugs.length}`);
    }
  }

  // llms.txt
  const llmsPath = path.join(bundleDir, 'llms.txt');
  stats.metaFilesChecked += 1;
  if (!fs.existsSync(llmsPath)) {
    fail('llms', `${bundleName}/llms.txt missing`);
  } else {
    const llms = fs.readFileSync(llmsPath, 'utf8');
    if (llms.trim().length < 200) {
      fail('llms', `${bundleName}/llms.txt unexpectedly short (${llms.trim().length} chars)`);
    }
    for (const slug of allSlugs.ruSlugs) {
      const u = `${RU_ORIGIN}/blog/${slug}/`;
      if (!llms.includes(u)) fail('llms', `${bundleName}/llms.txt missing RU article URL ${u}`);
    }
    for (const slug of allSlugs.enSlugs) {
      const u = `${EN_ORIGIN}/blog/${slug}/`;
      if (!llms.includes(u)) fail('llms', `${bundleName}/llms.txt missing EN article URL ${u}`);
    }
  }
}

function main() {
  checkNoEmDash();
  const distRes = checkBundleHtml('dist', DIST_DIR);
  const distEnRes = checkBundleHtml('dist-en', DIST_EN_DIR);
  checkReciprocalHreflang(distRes.canonicalMap, distEnRes.canonicalMap);
  const allSlugs = checkKeyAssetsAndBlogIndex(distRes.articleSlugs, distEnRes.articleSlugs);
  checkCrawlFiles('dist', DIST_DIR, RU_ORIGIN, 'ru', allSlugs.ruSlugs, allSlugs);
  checkCrawlFiles('dist-en', DIST_EN_DIR, EN_ORIGIN, 'en', allSlugs.enSlugs, allSlugs);

  console.log('[verify-seo] Summary:');
  console.log(`  em-dash files checked : ${stats.emDashFilesChecked}`);
  console.log(`  HTML pages checked    : ${stats.htmlFilesChecked}`);
  console.log(`  JSON-LD blocks parsed : ${stats.jsonLdBlocksChecked}`);
  console.log(`  canonical pages       : ${stats.canonicalPagesChecked}`);
  console.log(`  reciprocal hreflangs  : ${stats.hreflangPairsChecked}`);
  console.log(`  internal links/assets : ${stats.internalLinksChecked}`);
  console.log(`  same-page anchors     : ${stats.anchorLinksChecked}`);
  console.log(`  og:image targets      : ${stats.ogImagesChecked}`);
  console.log(`  key bundle assets     : ${stats.keyAssetsChecked}`);
  console.log(`  crawl/feed files      : ${stats.metaFilesChecked}`);

  if (errors.length > 0) {
    console.error(`\n[verify-seo] FAILED with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log('\n[verify-seo] PASS (0 errors)');
}

main();
