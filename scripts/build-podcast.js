// Add the podcast to a built copy of the current public site, independently
// of the in-progress editorial redesign that uses the same podcast template.
const fs = require('node:fs/promises');
const path = require('node:path');
const { head, podcastPage } = require('../templates/podcast');

function navigation(html) {
  if (html.includes('href="/podcast"')) return html;
  const link = '<a href="/podcast">Vocal Visionary Pod</a>';
  return html
    .replace('<a href="/rooted-women">Rooted Women</a>', '$&\n        ' + link)
    .replace('<li><a href="/rooted-women">Rooted Women Collective</a></li>', '$&\n            <li>' + link + '</li>');
}

async function buildPodcast(output) {
  const root = path.resolve(__dirname, '..');
  const home = navigation(await fs.readFile(path.join(output, 'index.html'), 'utf8'));
  const header = home.match(/<header class="header">[\s\S]*?<\/header>/)?.[0];
  const footer = home.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
  if (!header?.includes('href="/podcast"') || !footer) throw Error('Expected the current site header and footer');
  for (const file of ['assets/podcast.css', 'assets/podcast.js', 'assets/podcast-videos.js', 'assets/styles.css', 'assets/ashley-site.js', 'media/podcast']) {
    await fs.cp(path.join(root, file), path.join(output, file), {recursive:true});
  }
  for (const name of await fs.readdir(output, {recursive:true})) {
    if (!name.endsWith('.html')) continue;
    const file = path.join(output, name);
    const original = await fs.readFile(file, 'utf8');
    const updated = navigation(original);
    if (updated !== original) await fs.writeFile(file, updated);
  }
  await fs.writeFile(path.join(output, 'podcast.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>The Vocal Visionary Podcast · Ashley Miller</title>
  <meta name="description" content="Listen to The Vocal Visionary with Ashley Miller. Conversations about faith, courage, and taking the next step toward your God-sized dreams.">
  <link rel="canonical" href="https://www.ashleymillerlifecoach.com/podcast">
  <meta property="og:image" content="https://www.ashleymillerlifecoach.com/media/podcast/cover.webp">
  <link rel="icon" href="/assets/ashley-monogram.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/styles.css">
  <link rel="stylesheet" href="/assets/ashley-brand.css">
  <script defer src="/assets/site.js"></script>
  <script defer src="/assets/ashley-site.js"></script>
  ${head}
  <style>
    .header {position:sticky}
    .nav a[aria-current="page"] {background:#67152b !important}
    .site-footer {margin-top:0}
    .footer-top {grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))}
    .footer-links-list {overflow-wrap:anywhere}
  </style>
</head>
<body>
  ${header.replace('href="/podcast"', 'href="/podcast" aria-current="page"')}
  <main>${podcastPage()}</main>
  ${footer}
</body>
</html>`);
}

module.exports = { buildPodcast, navigation };
if (require.main === module) buildPodcast(path.resolve(process.argv[2])).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
