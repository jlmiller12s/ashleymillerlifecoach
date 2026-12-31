const test = require('node:test');
const assert = require('node:assert/strict');
const { header, themedPage } = require('../scripts/build-visionary');

test('primary navigation keeps the booking button fourth and Rooted Women last', () => {
  const nav = header('/book').match(/<nav\b[\s\S]*?<\/nav>/)[0];
  const top = nav.replace(/<div class="am-options">[\s\S]*?<\/div>/, '');
  assert.deepEqual([...top.matchAll(/<(?:a |summary)[^>]*>([^<]+)/g)].map(m => m[1]),
    ['About', '1:1 Coaching', 'Vocal Visionary Pod', 'Book a Call', 'Resources', 'Rooted Women']);
  assert.match(top, /href="\/book" class="am-book" aria-current="page">Book a Call/);
});

test('Resources groups the two coaching resources and marks the selected destination', () => {
  for (const path of ['/homeroom', '/no-permission-slip']) {
    const html = header(path);
    const menu = html.match(/<details[\s\S]*?<\/details>/)[0];
    assert.match(menu, /<summary>Resources/);
    assert.match(menu, /href="\/homeroom"/);
    assert.match(menu, /href="\/no-permission-slip"/);
    assert.ok(menu.includes(`href="${path}" aria-current="page"`));
    assert.equal((html.match(/aria-current=/g) || []).length, 1);
    assert.equal((html.match(/href="\/(homeroom|no-permission-slip)"/g) || []).length, 2);
    assert.match(html, /href="\/podcast">Vocal Visionary Pod/);
    assert.match(html, /href="\/book" class="am-book">Book a Call/);
  }
});

test('the theme leaves standalone pages without primary navigation and is idempotent', () => {
  const html = '<html><head></head><body><main><form action="/api/freebies"></form></main></body></html>';
  const themed = themedPage(html, '/quiz');
  assert.equal(themedPage(themed, '/quiz'), themed);
  assert.match(themed, /visionary-theme.css/);
  assert.doesNotMatch(themed, /am-header|visionary-nav.js/);
  assert.match(themed, /action="\/api\/freebies"/);
});

test('the nested workbook link resolves shared styles, actions and images from the site root', () => {
  const footer = '<footer class="site-footer"></footer>';
  const html = `<head><link href="assets/styles.css"></head><body><header class="header"></header><main><img src="media/peace-promise-cover.png"><a href="https://buy.stripe.com/link">Buy</a></main>${footer}</body>`;
  const result = themedPage(html, '/the-peace-promise', footer);
  assert.match(result, /href="\/assets\/styles.css"/);
  assert.match(result, /src="\/media\/peace-promise-cover.png"/);
  assert.match(result, /href="https:\/\/buy.stripe.com\/link"/);
  assert.match(result, /visionary-nav.js/);
});
