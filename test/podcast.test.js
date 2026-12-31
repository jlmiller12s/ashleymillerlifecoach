const test = require('node:test');
const assert = require('node:assert/strict');
const { navigation } = require('../scripts/build-podcast');
const { head, podcastPage } = require('../templates/podcast');
const visionary = require('../scripts/build-visionary');

test('both website headers link to the same podcast page, once', () => {
  const nav = '<nav><a href="/rooted-women">Rooted Women</a></nav>';
  const updated = navigation(nav);
  assert.equal(navigation(updated), updated);
  for (const html of [updated, visionary.header('/podcast')]) {
    assert.equal(html.match(/href="\/podcast"[^>]*>Vocal Visionary Pod</g)?.length, 1);
  }
});

test('feed discovery and direct RSS link agree, audio is opt-in', () => {
  const feed = 'https://media.rss.com/the-vocal-visionary/feed.xml';
  assert.ok(head.includes('type="application/rss+xml"') && head.includes(feed));
  assert.ok(podcastPage().includes('href="' + feed + '"'));
  assert.doesNotMatch(podcastPage(), /autoplay/);
});

test('video player and direct playlist link use Ashley’s dedicated playlist', () => {
  const html = podcastPage();
  assert.match(head, /src="\/assets\/podcast-videos.js"/);
  assert.match(html, /data-playlist="PLPpM-WICeLA8" data-trailer="reDbJvtjNKU"/);
  assert.match(html, /href="https:\/\/www.youtube.com\/playlist\?list=PLPpM-WICeLA8"/);
  assert.match(html, /<template id="vv-upcoming">[\s\S]*Episode 01[\s\S]*Episode 02[\s\S]*<\/template>/);
  assert.doesNotMatch(html, /\.mp4/);
});
