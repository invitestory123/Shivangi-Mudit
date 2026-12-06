/* Render bride & groom family cards and integrate YouTube background music with audio fallback. */
(() => {
  const cfg = window.INVITATION_CONFIG || {};

  function renderFamilies() {
    const grid = document.querySelector('#familiesGrid');
    const families = cfg.families;
    if (!grid || !families) return;

    grid.textContent = '';
    const sides = [families.bride, families.groom].filter(Boolean);

    sides.forEach((side) => {
      const card = document.createElement('article');
      card.className = 'family-card';

      const heading = document.createElement('h3');
      heading.textContent = side.heading || '';
      card.appendChild(heading);

      if (side.subheading) {
        const sub = document.createElement('span');
        sub.className = 'family-subheading';
        sub.textContent = side.subheading;
        card.appendChild(sub);
      }

      const groupsWrap = document.createElement('div');
      groupsWrap.className = 'family-groups';

      (side.groups || []).forEach((group) => {
        const groupEl = document.createElement('div');
        groupEl.className = 'family-group';

        const label = document.createElement('span');
        label.className = 'family-group-label';
        label.textContent = group.label || '';
        groupEl.appendChild(label);

        const namesWrap = document.createElement('p');
        namesWrap.className = 'family-group-names';
        (group.names || []).forEach((person) => {
          const line = document.createElement('span');
          line.textContent = person;
          namesWrap.appendChild(line);
        });
        groupEl.appendChild(namesWrap);
        groupsWrap.appendChild(groupEl);
      });

      card.appendChild(groupsWrap);
      grid.appendChild(card);
    });
  }

  function renderSongCredit() {
    const el = document.querySelector('#songCredit');
    const yt = cfg.media && cfg.media.youtubeMusic;
    if (!el || !yt || !yt.url) return;

    el.textContent = '';
    const prefix = document.createTextNode('♪ Music: ');
    const link = document.createElement('a');
    link.href = yt.url;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = yt.title || 'Listen on YouTube';
    el.appendChild(prefix);
    el.appendChild(link);
    el.hidden = false;
  }

  function setupYouTubeMusic() {
    const yt = cfg.media && cfg.media.youtubeMusic;
    const mount = document.querySelector('#ytMusicMount');
    const audio = document.querySelector('#backgroundMusic');
    const button = document.querySelector('#musicToggle');
    const label = document.querySelector('#musicLabel');
    const hero = document.querySelector('#hero');

    if (!yt || !yt.videoId || !mount || !button) return;
    // YouTube IFrame API requires http/https origins; use local <audio> fallback on file://
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

    let player = null;
    let playerReady = false;
    let ytFailed = false;
    let wantPlay = false;
    let isPlaying = false;
    let fallbackTimer = null;

    // Defer placeholder <audio> so only the requested YouTube track plays; restore if YouTube fails
    const fallbackSrc = audio ? audio.getAttribute('src') || audio.src : '';
    if (audio && fallbackSrc) {
      audio.removeAttribute('src');
      audio.load();
    }

    const syncUI = () => {
      button.setAttribute('aria-label', isPlaying ? 'Pause background music' : 'Play background music');
      button.setAttribute('aria-pressed', String(isPlaying));
      button.classList.toggle('is-playing', isPlaying);
      if (label) label.textContent = isPlaying ? 'Playing' : 'Music';
    };

    const fallbackToAudio = () => {
      if (ytFailed) return;
      ytFailed = true;
      clearTimeout(fallbackTimer);
      if (audio && fallbackSrc) {
        audio.src = fallbackSrc;
        audio.muted = false;
        if (wantPlay) {
          const p = audio.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      }
    };

    const startYouTube = () => {
      wantPlay = true;
      if (!playerReady || !player || ytFailed) {
        clearTimeout(fallbackTimer);
        fallbackTimer = setTimeout(() => {
          if (!playerReady && !ytFailed) fallbackToAudio();
        }, 6000);
        return;
      }
      try {
        player.unMute();
        player.setVolume(65);
        player.playVideo();
      } catch (_) {
        fallbackToAudio();
      }
    };

    const pauseYouTube = () => {
      wantPlay = false;
      if (playerReady && player && !ytFailed) {
        try {
          player.pauseVideo();
        } catch (_) {}
      }
      isPlaying = false;
      syncUI();
    };

    // Intercept #musicToggle before v5-playback.js capture handler when YouTube is active
    button.addEventListener(
      'click',
      (event) => {
        if (ytFailed) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (isPlaying) {
          pauseYouTube();
        } else {
          startYouTube();
        }
      },
      true
    );

    if (hero) {
      const onHeroOpen = () => {
        if (!ytFailed) startYouTube();
      };
      hero.addEventListener('click', onHeroOpen);
      hero.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') onHeroOpen();
      });
    }

    const createPlayer = () => {
      if (!window.YT || !window.YT.Player || player) return;
      const target = document.createElement('div');
      target.id = 'ytMusicFrame';
      mount.appendChild(target);

      player = new window.YT.Player('ytMusicFrame', {
        height: '1',
        width: '1',
        videoId: yt.videoId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          loop: 1,
          modestbranding: 1,
          playsinline: 1,
          playlist: yt.videoId,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            playerReady = true;
            clearTimeout(fallbackTimer);
            if (wantPlay) startYouTube();
          },
          onStateChange: (event) => {
            if (!window.YT || !window.YT.PlayerState) return;
            if (event.data === window.YT.PlayerState.PLAYING) {
              isPlaying = true;
              clearTimeout(fallbackTimer);
              syncUI();
            } else if (
              event.data === window.YT.PlayerState.PAUSED ||
              event.data === window.YT.PlayerState.ENDED
            ) {
              isPlaying = false;
              syncUI();
            }
          },
          onError: () => {
            fallbackToAudio();
          },
        },
      });
    };

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      createPlayer();
    };

    if (window.YT && window.YT.Player) {
      createPlayer();
    } else {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = fallbackToAudio;
      document.head.appendChild(tag);
    }
  }

  function init() {
    renderFamilies();
    renderSongCredit();
    setupYouTubeMusic();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
