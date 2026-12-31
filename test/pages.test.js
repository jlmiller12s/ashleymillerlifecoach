const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { applyIntro, readPages, buildPages } = require('../scripts/pages');
const { header } = require('../scripts/build-visionary');

async function fixture(t) {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'ashley-pages-'));
  t.after(() => fs.rm(folder, {recursive: true, force: true}));
  return folder;
}

test('intro files support line breaks and preserve literal text', async t => {
  const file = path.join(await fixture(t), 'home.txt');
  const html = '<h1>{{headline}}</h1><p>{{intro}}</p>';
  await fs.writeFile(file, 'Faith\r\n& hope\r\n\r\n<script> $&');
  assert.equal(await applyIntro(html, file), '<h1>Faith<br>&amp; hope</h1><p>&lt;script&gt; $&amp;</p>');
  await fs.writeFile(file, 'Only a heading');
  await assert.rejects(applyIntro(html, file), /blank line/);
});

test('new pages have a shared menu, safe formatting and clean URLs, and can be retired', async t => {
  const dir = await fixture(t);
  const output = await fixture(t);
  await fs.writeFile(path.join(output, 'index.html'), '<footer class="site-footer">Shared footer</footer>');
  await fs.writeFile(path.join(dir, 'README.md'), 'Directions');
  await fs.writeFile(path.join(dir, '_draft.md'), 'Draft');
  const file = path.join(dir, 'workshops.md');
  await fs.writeFile(file, '# Faith & <Hope>\n\n## Next gathering\n\n[Contact Ashley](/contact)\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))');
  const pages = await readPages(dir);
  assert.equal(pages.length, 1);
  assert.match(header('/', pages), /href="\/pages\/workshops">Faith &amp; &lt;Hope&gt;/);
  await buildPages(output, pages);
  const result = path.join(output, 'pages/workshops.html');
  const html = await fs.readFile(result, 'utf8');
  assert.match(html, /href="\/pages\/workshops" aria-current="page"/);
  assert.match(html, /<h2>Next gathering<\/h2>/);
  assert.match(html, /href="\/contact"/);
  assert.match(html, /Shared footer/);
  assert.doesNotMatch(html, /<script>alert|href="javascript:/);
  await fs.unlink(file);
  await buildPages(output, await readPages(dir));
  await assert.rejects(fs.access(result), {code: 'ENOENT'});
});

test('malformed pages fail the build with editing guidance', async t => {
  const dir = await fixture(t);
  const file = path.join(dir, 'events.md');
  await fs.writeFile(file, 'No heading');
  await assert.rejects(readPages(dir), /# Title/);
  await fs.rename(file, path.join(dir, 'My Events.md'));
  await assert.rejects(readPages(dir), /workshops.md/);
});
