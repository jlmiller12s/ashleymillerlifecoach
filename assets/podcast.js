(() => {
  const page = document.querySelector('.vv');
  const feed = page.querySelector('.vv-feed').href;
  const copy = page.querySelector('.vv-copy-link');
  const feedback = page.querySelector('.vv-feedback');
  if (navigator.clipboard?.writeText) {
    copy.hidden = false;
    let timer;
    copy.addEventListener('click', async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(feed);
        feedback.textContent = 'RSS link copied';
        timer = setTimeout(() => { feedback.textContent = ''; }, 3000);
      } catch {
        feedback.textContent = 'Copy this link: ' + feed;
      }
    });
  }

  const player = page.querySelector('.vv-player');
  const audio = player.querySelector('audio');
  const play = player.querySelector('button');
  const slider = player.querySelector('input');
  const status = page.querySelector('.vv-status');
  const format = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

  async function loadLatest() {
    const response = await fetch(feed, { credentials: 'omit', signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw Error('Feed unavailable');
    const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
    const items = [...xml.querySelectorAll('channel > item')];
    const item = items.find(entry => {
      const media = entry.querySelector('enclosure');
      return media?.getAttribute('type')?.startsWith('audio/') &&
        media.getAttribute('url')?.startsWith('https://') && entry.querySelector('title');
    });
    if (!item) throw Error('No audio');
    const itunes = key => item.getElementsByTagNameNS('http://www.itunes.com/dtds/podcast-1.0.dtd', key)[0]?.textContent;
    const trailer = itunes('episodeType') === 'trailer';
    const title = item.querySelector('title').textContent.trim().replace(/^Introducing The Vocal Visionary:\s*/i, '');
    player.querySelector('[data-kind]').textContent = trailer ? 'Podcast trailer' : 'Latest episode';
    player.querySelector('[data-title]').textContent = title;
    const length = (itunes('duration') || '0').split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
    function updateTime() {
      const duration = Number.isFinite(audio.duration) ? audio.duration : length;
      const now = audio.currentTime;
      slider.disabled = !duration;
      slider.max = duration || 1;
      slider.value = now;
      slider.style.setProperty('--progress', (100 * now / slider.max) + '%');
      slider.setAttribute('aria-valuetext', format(now) + (duration ? ' of ' + format(duration) : ''));
      player.querySelector('[data-time]').textContent = format(now) + (duration ? ' / ' + format(duration) : '');
    }
    function updatePlay() {
      play.setAttribute('aria-label', (audio.paused ? 'Play ' : 'Pause ') + title);
      play.querySelector('path').setAttribute('d', audio.paused ? 'M6 3v18l15-9Z' : 'M5 4h5v16H5zM14 4h5v16h-5z');
    }
    function unavailable() {
      status.textContent = 'Audio unavailable here. Listen on RSS.com below.';
    }
    audio.addEventListener('error', unavailable);
    audio.addEventListener('play', updatePlay);
    audio.addEventListener('pause', updatePlay);
    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateTime);
    play.addEventListener('click', () => {
      status.textContent = '';
      if (audio.paused) audio.play().catch(unavailable);
      else audio.pause();
    });
    slider.addEventListener('input', () => {
      audio.currentTime = Number(slider.value);
      updateTime();
    });
    audio.src = item.querySelector('enclosure').getAttribute('url');
    updateTime();
    updatePlay();
    player.hidden = false;
  }
  loadLatest().catch(() => {
    status.textContent = 'Listen to the latest audio on RSS.com.';
  });
})();
