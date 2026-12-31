const fs = require('node:fs/promises');
const path = require('node:path');
const markdown = require('markdown-it')({ html: false });
const { escapeHtml } = markdown.utils;
const { header } = require('./build-visionary');

async function applyIntro(html, file) {
  if (!html.includes('{{headline}}')) return html;
  const parts = (await fs.readFile(file, 'utf8')).trim().split(/\r?\n[ \t]*\r?\n+/);
  if (parts.length !== 2 || !parts.every(s => s.trim())) {
    throw Error(file + ' needs a headline, a blank line and one introductory paragraph.');
  }
  // These placeholders only occur in text nodes.
  const text = s => escapeHtml(s.trim()).replaceAll('&quot;', '"');
  return html.replace('{{headline}}', () => text(parts[0]).replace(/\r?\n/g, '<br>'))
    .replace('{{intro}}', () => text(parts[1]));
}

async function readPages(folder) {
  const pages = [];
  for (const file of (await fs.readdir(folder)).sort()) {
    if (file === 'README.md' || file.startsWith('_')) continue;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(file)) {
      throw Error('Use a name like workshops.md for pages/' + file);
    }
    const source = (await fs.readFile(path.join(folder, file), 'utf8')).trim();
    const [heading, ...lines] = source.split(/\r?\n/);
    const title = heading.match(/^#\s+(.+)/)?.[1].trim();
    const body = lines.join('\n').trim();
    if (!title || !body || markdown.parse(body, {}).some(t => t.type === 'heading_open' && t.tag === 'h1')) {
      throw Error(file + ' needs one # Title at the top, followed by page text. Use ## for section headings.');
    }
    const slug = file.slice(0, -3);
    pages.push({ slug, url: '/pages/' + slug, title, content: markdown.render(body) });
  }
  return pages;
}

async function buildPages(output, pages) {
  const folder = path.join(output, 'pages');
  await fs.mkdir(folder, { recursive: true });
  // This folder is reserved for generated Markdown pages. Drop retired files on rebuild.
  for (const name of await fs.readdir(folder)) {
    if (/^[a-z0-9-]+\.html$/.test(name) && !pages.some(p => p.slug + '.html' === name)) {
      await fs.unlink(path.join(folder, name));
    }
  }
  if (!pages.length) return;
  const home = await fs.readFile(path.join(output, 'index.html'), 'utf8');
  const footer = home.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
  if (!footer) throw Error('Expected the shared site footer.');
  for (const { slug, url, title, content } of pages) {
    await fs.writeFile(path.join(folder, slug + '.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · Ashley Miller</title>
  <link rel="canonical" href="https://www.ashleymillerlifecoach.com${url}">
  <link rel="icon" href="/assets/ashley-monogram.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/styles.css">
  <link rel="stylesheet" href="/assets/ashley-brand.css">
  <link rel="stylesheet" href="/assets/visionary-theme.css">
  <script defer src="/assets/visionary-nav.js"></script>
  <script defer src="/_vercel/insights/script.js"></script>
</head>
<body data-marketing data-page="article">
  ${header(url, pages)}
  <main class="am-article">
    <header><span class="visual-label">Ashley Miller</span><h1>${escapeHtml(title)}</h1></header>
    <article>${content}</article>
  </main>
  ${footer}
</body>
</html>`);
  }
}

module.exports = { applyIntro, readPages, buildPages };
