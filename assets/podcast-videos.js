(() => {
  const grid = document.querySelector('.vv-videos[data-playlist]');
  if (!grid) return;
  const more = document.querySelector('.vv-more');
  const upcoming = document.querySelector('#vv-upcoming').content.children;
  const embed = 'https://www.youtube-nocookie.com/embed/';

  function addPlayer(src, title) {
    const card = document.createElement('article');
    card.className = 'vv-video';
    const frame = document.createElement('iframe');
    frame.title = title;
    frame.allowFullscreen = true;
    frame.allow = 'encrypted-media; picture-in-picture';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.loading = 'lazy';
    frame.src = src;
    card.append(frame);
    grid.append(card);
    return frame;
  }

  // This is a working playlist embed even when the optional JS API is blocked.
  const params = new URLSearchParams({
    list: grid.dataset.playlist, origin: location.origin, enablejsapi: '1', playsinline: '1'
  });
  const first = addPlayer(embed + 'videoseries?' + params, 'The Vocal Visionary playlist');

  function showEpisodes({target}) {
    const list = target.getPlaylist();
    if (!Array.isArray(list)) return;
    const trailer = grid.dataset.trailer;
    const ids = [...new Set(list.filter(id => typeof id === 'string' && /^[\w-]{11}$/.test(id) && id !== trailer))];
    // Ashley's list starts with the trailer and appends new episodes at the end.
    // If she puts new episodes before the trailer, honor that order instead.
    if (list[0] === trailer) ids.reverse();
    if (!ids.length) {
      target.destroy();
      grid.replaceChildren(upcoming[0].cloneNode(true), upcoming[1].cloneNode(true));
      return;
    }
    if (target.getPlayerState() !== 1 && list[0] !== ids[0]) target.cueVideoById(ids[0]);
    first.title = 'The Vocal Visionary – latest video';
    if (ids.length === 1) grid.append(upcoming[1].cloneNode(true));

    let index = 1;
    function appendBatch(count) {
      const end = Math.min(index + count, ids.length);
      while (index < end) {
        addPlayer(embed + ids[index] + '?playsinline=1', 'The Vocal Visionary – video ' + (index + 1));
        index++;
      }
      more.hidden = index >= ids.length;
    }
    appendBatch(1);
    more.addEventListener('click', () => appendBatch(4));
  }

  function connect() {
    new YT.Player(first, { events: { onReady: showEpisodes } });
  }
  if (window.YT?.Player) return connect();
  window.onYouTubeIframeAPIReady = connect;
  const api = document.createElement('script');
  api.src = 'https://www.youtube.com/iframe_api';
  document.head.append(api);
})();
