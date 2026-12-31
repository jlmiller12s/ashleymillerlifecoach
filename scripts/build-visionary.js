// Apply the shared theme after the current site's page, edition and podcast builds.
const fs = require('node:fs/promises');
const path = require('node:path');

const { escapeHtml } = require('markdown-it')().utils;

function header(route, pages = []) {
  const current = href => href === route ? ' aria-current="page"' : '';
  const resource = route.startsWith('/pages/') || ['/homeroom', '/no-permission-slip'].includes(route);
  const rooted = ['/the-peace-promise', '/rooted-women/peace-promise'].includes(route);
  return `<header class="am-header">
    <div class="am-bar">
      <a class="am-brand" href="/" aria-label="Ashley Miller Life Coach home">
        <span class="am-monogram" aria-hidden="true">AM</span>
        <span>Ashley Miller<small>Life Coach</small></span>
      </a>
      <button class="am-toggle" type="button" aria-expanded="false" aria-controls="am-nav" aria-label="Toggle menu">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
      </button>
      <nav id="am-nav" class="am-nav" aria-label="Primary">
        <a href="/about"${current('/about')}>About</a>
        <a href="/coaching"${current('/coaching')}>1:1 Coaching</a>
        <a href="/podcast"${current('/podcast')}>Vocal Visionary Pod</a>
        <a href="/book" class="am-book"${current('/book')}>Book a Call</a>
        <details class="am-resources${resource ? ' am-section' : ''}">
          <summary>Resources<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 6 5 5 5-5"/></svg></summary>
          <div class="am-options">
            <a href="/homeroom"${current('/homeroom')}>Homeroom</a>
            <a href="/no-permission-slip"${current('/no-permission-slip')}>No Permission Slip</a>${pages.map(({url, title}) => `
            <a href="${url}"${current(url)}>${escapeHtml(title)}</a>`).join('')}
          </div>
        </details>
        <a href="/rooted-women"${rooted ? ' class="am-section"' : current('/rooted-women')}>Rooted Women</a>
      </nav>
    </div>
  </header>`;
}

// Old pages carried their own inline colors, including !important declarations.
// Keep sizes, visibility, signup attributes and all other presentation intact.
function harmonizeStyle(style) {
  return style
    .replace(/#(?:4a5568|2d3748|2e2926|333|444|555)\b/gi, 'var(--am-ink)')
    .replace(/#(?:718096|666|777|888)\b/gi, 'var(--am-muted)')
    .replace(/#(?:e0218a|0e7c80|3b3f25|3b3225)\b/gi, 'var(--am-wine)')
    .replace(/#(?:cbd5e0|e2e8f0)\b/gi, 'var(--am-border)')
    .replace(/#(?:e8f8f8|fff0f5)\b/gi, 'var(--am-rose)')
    .replace(/rgba\((?:123,44,191|20,163,168|224,33,138|91,93,70|107,112,70),/g, 'rgba(103,21,43,');
}

const accents = {
  '/': ["Good news: you don't need one.", "Good news: <em>you don't need one.</em>"],
  '/about': ["Your next chapter's biggest fan.", "<em>Your next chapter's biggest fan.</em>"],
  '/coaching': ['"Here\'s my next step."', '<em>"Here\'s my next step."</em>'],
  '/homeroom': ["Your seat's saved.", "<em>Your seat's saved.</em>"],
  '/no-permission-slip': ['slip required.', 'slip <em>required.</em>'],
  '/rooted-women': ['Growing together.', '<em>Growing together.</em>'],
  '/book': ['your next step.', 'your <em>next step.</em>'],
  '/the-peace-promise': ['Peace Promise', 'Peace <em>Promise</em>']
};

function themedPage(html, route, footer, pages) {
  if (html.includes('/assets/visionary-theme.css')) return html;
  const primary = /<header class="header">[\s\S]*?<\/header>/;
  const hasNav = primary.test(html);
  const sitePage = html.includes('class="site-footer"');
  const page = route.slice(1).replaceAll('/', '-') || 'home';
  html = html.replace(/<body\b/, `<body data-page="${page}"${sitePage ? ' data-marketing' : ''}`);
  if (hasNav) html = html.replace(primary, () => header(route, pages))
    .replace("document.querySelector('.header')", "document.querySelector('.am-header')");
  if (sitePage) {
    html = html.replace(/<footer class="site-footer">[\s\S]*?<\/footer>/, footer)
      .replace(/(<main\b[^>]*?) style="padding-top:\s*\d+px;?"/, '$1')
      .replace(/style="[^"]*"/g, harmonizeStyle);
    if (accents[route]) html = html.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/, h => h.replace(...accents[route]));
    if (route === '/') {
      html = html.replace(/<div style="display:flex; justify-content:flex-start; margin-bottom:16px;">[\s\S]*?<\/div>\s*<\/div>/,
        '<span class="visual-label">Faith-Centered Life Coaching</span>');
    }
    if (route === '/book') {
      html = html.replace(/data-url="(https:\/\/calendly.com\/[^"?]+)"/,
        'data-url="$1?background_color=fffaf6&amp;text_color=51343a&amp;primary_color=67152b"');
    }
    if (route === '/coaching') {
      html = html.replace('<h2>Your Next AssignMEANT Roadmap</h2>', '<h2 id="roadmap">Your Next AssignMEANT Roadmap</h2>')
        .replace(/(<strong>Week \d+:[^<]+<\/strong>)\s*(?:&mdash;|—)\s*/g, '$1 ');
    }
    // Keep the date-aware price badge. The duplicate static caption persisted
    // even after the offer switched to annual enrollment.
    if (route === '/homeroom') {
      html = html.replace(/(<div[^>]+id="homeroom-pill"[^>]*>[^<]*<\/div>)\s*<div style="[^"]*">\s*Black Friday Special\s*<\/div>/, '$1');
    }
    // The nested workbook URL also needs absolute asset paths.
    html = html.replace(/\b(href|src)="(assets|media)\//g, '$1="/$2/');
  }
  return html.replace('</head>', `  <link rel="stylesheet" href="/assets/visionary-theme.css">
  ${hasNav ? '<script defer src="/assets/visionary-nav.js"></script>' : ''}
</head>`);
}

async function buildVisionary(output, pages) {
  const home = await fs.readFile(path.join(output, 'index.html'), 'utf8');
  const footer = home.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
  if (!footer) throw Error('Expected the production Ashley Miller home page');
  const aliases = {'/index':'/', '/booking':'/book', '/rooted-women/peace-promise':'/the-peace-promise'};
  const icon = path.join(output, 'assets/ashley-monogram.svg');
  const svg = await fs.readFile(icon, 'utf8');
  await fs.writeFile(icon, svg.replaceAll('#1A1A1A', '#67152b').replaceAll('#E8C4BE','#f5d5cb')
    .replace("'Playfair Display', Georgia", 'Georgia'));
  for (const name of await fs.readdir(output, {recursive:true})) {
    if (!name.endsWith('.html')) continue;
    const file = path.join(output, name);
    const route = '/' + name.slice(0,-5).split(path.sep).join('/');
    const html = await fs.readFile(file, 'utf8');
    await fs.writeFile(file, themedPage(html, aliases[route] || route, footer, pages));
  }
  await require('./build-newsletter').buildNewsletter(output);
}
module.exports = { buildVisionary, themedPage, header };
