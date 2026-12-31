const fs = require('node:fs/promises');
const path = require('node:path');

async function buildNewsletter(output) {
  const template = file => fs.readFile(path.join(__dirname, '../templates', file), 'utf8');
  const seal = await template('letter-seal.svg');
  const hero = (await template('newsletter.html')).replace('SEAL', seal);
  const styles = '<link rel="stylesheet" href="/assets/newsletter.css">';
  const link = '<li><a href="/newsletter"><strong>The Visionary Edit newsletter</strong></a></li>';
  const strip = copy => `<section class="ve-strip"><div>${seal}
    <div><h2>The Visionary <em>Edit</em></h2><p>${copy}</p></div>
    <a class="ve-join" href="/newsletter">Join the newsletter <span aria-hidden="true">→</span></a>
  </div></section>`;

  for (const name of await fs.readdir(output, {recursive:true})) {
    if (!name.endsWith('.html') || name === 'newsletter.html') continue;
    const file = path.join(output, name);
    let html = await fs.readFile(file, 'utf8');
    if (!html.includes('<footer class="site-footer">') || html.includes(link)) continue;
    html = html.replace('<li><a href="/contact">Contact Ashley</a></li>', link + '\n            $&');
    if (!html.includes(link)) throw Error('Missing contact link in ' + name);
    if (name === 'index.html' || name === 'podcast.html') {
      const home = name === 'index.html';
      const copy = home ? 'A note from Ashley every Tuesday to help you take the next step toward your dream.'
        : 'Take the conversation into your week with a Tuesday note from Ashley.';
      const before = home ? /<section class="hero [\s\S]*?<\/section>/ : /<section class="vv-hero"[\s\S]*?<\/section>/;
      if (!before.test(html)) throw Error('Missing newsletter placement in ' + name);
      html = html.replace(before, '$&\n' + strip(copy)).replace('</head>', styles + '\n</head>');
    }
    await fs.writeFile(file, html);
  }
  const home = await fs.readFile(path.join(output, 'index.html'), 'utf8');
  const header = home.match(/<header class="am-header">[\s\S]*?<\/header>/)?.[0];
  const footer = home.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
  if (!header || !footer?.includes(link)) throw Error('Expected the current site navigation');
  await fs.writeFile(path.join(output, 'newsletter.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>The Visionary Edit · Ashley Miller</title>
  <meta name="description" content="Your dreams deserve more than someday. Join Ashley Miller every Tuesday for biblical wisdom, practical action steps, and updates from The Vocal Visionary.">
  <link rel="canonical" href="https://ashleymillerlifecoach.com/newsletter">
  <meta property="og:title" content="The Visionary Edit · Ashley Miller">
  <meta property="og:description" content="Your dreams deserve more than someday. A weekly note from Ashley, every Tuesday.">
  <meta property="og:url" content="https://ashleymillerlifecoach.com/newsletter">
  <meta property="og:image" content="https://ashleymillerlifecoach.com/media/editorial/ashley-story-960.webp">
  <link rel="icon" href="/assets/ashley-monogram.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/styles.css">
  <link rel="stylesheet" href="/assets/ashley-brand.css">
  <link rel="stylesheet" href="/assets/visionary-theme.css">
  ${styles}
  <script defer src="/assets/visionary-nav.js"></script>
  <script defer src="/assets/newsletter.js"></script>
</head>
<body data-marketing data-page="newsletter">
  ${header}
  <main>${hero}</main>
  ${footer}
</body>
</html>`);
}
module.exports = { buildNewsletter };
