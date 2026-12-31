// Publish only public assets. Server libraries, tests, source documents and
// credentials must never be served as static files by Vercel.
const fs = require('node:fs/promises');
const path = require('node:path');

const { applyIntro, readPages, buildPages } = require('./pages');

async function build() {
  const root = path.resolve(__dirname, '..');
  const output = path.join(root, 'public');
  await fs.mkdir(output, { recursive: true });

  const pages = await readPages(path.join(root, 'pages'));
  for (const entry of await fs.readdir(root, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.html') && (entry.name === 'index.html' || !entry.name.startsWith('index.'))) {
      const source = await fs.readFile(path.join(root, entry.name), 'utf8');
      const name = entry.name === 'index.html' ? 'home' : entry.name.slice(0, -5);
      const html = await applyIntro(source, path.join(root, 'content/intros', name + '.txt'));
      await fs.writeFile(path.join(output, entry.name), html);
    }
  }

  for (const name of ['assets', 'media', 'downloads']) {
    await fs.cp(path.join(root, name), path.join(output, name), { recursive: true });
  }

  // Support /rooted-women/peace-promise directly
  const rootedDir = path.join(output, 'rooted-women');
  await fs.mkdir(rootedDir, { recursive: true });
  await fs.copyFile(path.join(root, 'the-peace-promise.html'), path.join(rootedDir, 'peace-promise.html'));

  // Clean aliases for legal & book pages
  await fs.copyFile(path.join(root, 'privacy-policy.html'), path.join(output, 'privacy.html'));
  await fs.copyFile(path.join(root, 'terms-of-use.html'), path.join(output, 'terms.html'));
  await fs.copyFile(path.join(root, 'refund-policy.html'), path.join(output, 'refunds.html'));
  await fs.copyFile(path.join(output, 'book.html'), path.join(output, 'booking.html'));

  try {
    await fs.copyFile(path.join(root, 'logo-v1.png'), path.join(output, 'logo-v1.png'));
  } catch (e) {}

  await require('./build-editions').buildEditions(output);
  await require('./build-podcast').buildPodcast(output);
  await require('./build-visionary').buildVisionary(output, pages);
  await buildPages(output, pages);
  console.log('Public site built successfully for Ashley Miller Life Coach.');
}

build().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
