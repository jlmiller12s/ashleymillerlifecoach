const feed = 'https://media.rss.com/the-vocal-visionary/feed.xml';
const show = 'https://rss.com/podcasts/the-vocal-visionary/';
const playlist = 'PLPpM-WICeLA8';
const head = `<link rel="alternate" type="application/rss+xml" title="The Vocal Visionary" href="${feed}">
  <link rel="stylesheet" href="/assets/podcast.css">
  <script defer src="/assets/podcast.js"></script>
  <script defer src="/assets/podcast-videos.js"></script>`;

function placeholder(number) {
  return `<article class="vv-video">
    <img src="/media/podcast/episode-${number}.webp" width="960" height="540" loading="lazy" alt="">
    <div class="vv-caption"><h3>Episode ${number}</h3><span class="vv-label">Coming soon</span></div>
  </article>`;
}

function podcastPage() {
  return `<div class="vv">
    <section class="vv-hero" aria-labelledby="vv-name">
      <div class="vv-width vv-split">
        <div class="vv-art">
          <img src="/media/podcast/cover.webp" width="960" height="960" fetchpriority="high" alt="Ashley Miller on the cover of The Vocal Visionary">
        </div>
        <div class="vv-copy">
          <p class="vv-label vv-host">A podcast with Ashley Miller</p>
          <h1 id="vv-name">The Vocal <em>Visionary</em></h1>
          <p class="vv-intro">That dream God put on your heart? Let’s talk about what it takes to get started. Join me every Tuesday for honest conversations about faith, courage, and your next move.</p>
          <div class="vv-player" hidden>
            <audio preload="none"></audio>
            <button class="vv-play" type="button" aria-label="Play">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3v18l15-9Z"/></svg>
            </button>
            <div class="vv-track">
              <p class="vv-label" data-kind></p>
              <h2 data-title></h2>
              <div class="vv-controls">
                <input type="range" min="0" max="100" step="1" value="0" aria-label="Seek audio">
                <span data-time></span>
              </div>
            </div>
          </div>
          <p role="status" class="vv-status"></p>
          <div class="vv-links">
            <a class="vv-listen" href="${show}" target="_blank" rel="noopener">Listen on RSS.com <span aria-hidden="true">↗</span></a>
            <a class="vv-feed" href="${feed}" target="_blank" rel="noopener">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="19" r="1.5" fill="currentColor"/><path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16"/></svg>
              RSS Feed</a>
            <button type="button" class="vv-copy-link" aria-label="Copy RSS feed link" title="Copy RSS feed link" hidden>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/></svg>
            </button>
          </div>
          <span class="vv-feedback" role="status"></span>
        </div>
      </div>
    </section>
    <section class="vv-watch vv-width" aria-labelledby="vv-youtube">
      <h2 id="vv-youtube"><svg width="38" height="28" viewBox="0 0 38 28" aria-hidden="true"><rect y="1" width="38" height="26" rx="7" fill="currentColor"/><path d="M15 8v12l10-6Z" fill="white"/></svg> Watch on <em>YouTube</em></h2>
      <div class="vv-videos" data-playlist="${playlist}" data-trailer="reDbJvtjNKU"></div>
      <template id="vv-upcoming">${placeholder('01')}${placeholder('02')}</template>
      <div class="vv-playlist-links">
        <button class="vv-more" type="button" hidden>Show more episodes</button>
        <a href="https://www.youtube.com/playlist?list=${playlist}" target="_blank" rel="noopener">View full playlist on YouTube <span aria-hidden="true">↗</span></a>
      </div>
    </section>
  </div>`;
}

module.exports = { head, podcastPage };
