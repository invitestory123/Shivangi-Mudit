/* Render bride & groom family cards and integrate YouTube background music with audio fallback. */
(() => {
  const cfg = window.INVITATION_CONFIG || {};

  function renderCoupleOrder() {
    const groomFirst = cfg.couple && cfg.couple.groom && cfg.couple.groom.name
      ? cfg.couple.groom.name.split(' ')[0]
      : 'Dr.\u00A0Mudit';
    const brideFirst = cfg.couple && cfg.couple.bride && cfg.couple.bride.name
      ? cfg.couple.bride.name.split(' ')[0]
      : 'Dr.\u00A0Shivangi';

    ['#welcomeSignature', '#closingNames'].forEach((selector) => {
      const el = document.querySelector(selector);
      if (!el) return;
      el.textContent = '';
      el.appendChild(document.createTextNode(`${groomFirst} `));
      const amp = document.createElement('span');
      amp.textContent = '&';
      el.appendChild(amp);
      el.appendChild(document.createTextNode(` ${brideFirst}`));
    });
  }

  function renderFamilies() {
    const grid = document.querySelector('#familiesGrid');
    const families = cfg.families;
    if (!grid || !families) return;

    grid.textContent = '';
    const sides = [families.groom].filter(Boolean);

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
    let wantPlay = false;
    let isPlaying = false;

    // Ensure no placeholder <audio> plays before, during, or after the YouTube song
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }

    const syncUI = () => {
      button.setAttribute('aria-label', isPlaying ? 'Pause background music' : 'Play background music');
      button.setAttribute('aria-pressed', String(isPlaying));
      button.classList.toggle('is-playing', isPlaying);
      if (label) label.textContent = isPlaying ? 'Playing' : 'Music';
    };

    const startYouTube = () => {
      wantPlay = true;
      if (!playerReady || !player) return;
      try {
        player.unMute();
        player.setVolume(65);
        player.playVideo();
      } catch (_) {}
    };

    const pauseYouTube = () => {
      wantPlay = false;
      if (playerReady && player) {
        try {
          player.pauseVideo();
        } catch (_) {}
      }
      isPlaying = false;
      syncUI();
    };

    // Own #musicToggle so placeholder audio / v5-playback never starts a second audio track
    button.addEventListener(
      'click',
      (event) => {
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
      const onHeroOpen = () => startYouTube();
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
        height: '200',
        width: '200',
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
            if (wantPlay) startYouTube();
          },
          onStateChange: (event) => {
            if (!window.YT || !window.YT.PlayerState) return;
            if (event.data === window.YT.PlayerState.PLAYING) {
              isPlaying = true;
              syncUI();
            } else if (
              event.data === window.YT.PlayerState.PAUSED ||
              event.data === window.YT.PlayerState.ENDED
            ) {
              isPlaying = false;
              syncUI();
            }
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
      document.head.appendChild(tag);
    }
  }

  function init() {
    renderCoupleOrder();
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
