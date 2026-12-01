/* Layered feature demos get one subtle cue at their reading pause.
   Every layer starts and ends at its authored position and opacity. */
(() => {
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const easing = 'cubic-bezier(.22, 1, .36, 1)';
  const move = (x, y, scale = 1) =>
    `translate(calc(${x} * var(--art-u)), calc(${y} * var(--art-u))) scale(${scale})`;
  const layer = (name, from, delay = 0, duration = 600, origin = '50% 50%') =>
    ({ selector: `[data-layer="${name}"]`, from, delay, duration, origin });

  const sequences = {
    assistant: [
      layer('headline', move(0, -2), 0, 440),
      layer('first-line-selected', 'scaleX(.97)', 40, 480, '0% 50%'),
      layer('second-line-selected', 'scaleX(.97)', 100, 480, '0% 50%'),
      layer('headline-focus-underline', 'scaleX(.95)', 160, 440, '0% 50%')
    ],
    simulate: [
      layer('before', move(-4, 0), 0, 460),
      layer('after', move(4, 0, 1.015), 60, 500),
      layer('publish-actions', move(0, -3), 140, 440)
    ],
    collections: [
      layer('job-openings', move(0, -8), 0, 560),
      layer('events', move(0, 8), 40, 560),
      layer('products', move(0, -3, 1.015), 100, 560)
    ],
    forms: [
      layer('add-form', move(4, 0, 1.015), 0, 480),
      layer('export-csv', move(4, 0, 1.015), 100, 480)
    ],
    analytics: [
      ...Array.from({ length: 10 }, (_, i) =>
        layer(`day-${i + 1}`, 'scaleY(.9)', i * 16, 440, '50% 100%')),
      layer('main-goal', move(-4, -3, 1.01), 120, 500),
      layer('rewrite-idea', move(0, 4), 180, 460)
    ],
    profiles: [
      layer('audience-menu', move(0, -4, 1.01), 0, 500, '100% 0%'),
      layer('current-student', move(3, 0), 100, 440),
      layer('employer', move(3, 0), 160, 440)
    ]
  };

  const artworks = [...document.querySelectorAll('.feature-row__media [data-artwork]')]
    .map(artwork => ({
      artwork,
      media: artwork.closest('.feature-row__media'),
      row: artwork.closest('.feature-row'),
      content: artwork.closest('.feature-row__content'),
      parts: (sequences[artwork.dataset.artwork] || []).map(part => ({
        ...part, element: artwork.querySelector(part.selector)
      })).filter(part => part.element),
      animations: [],
      cueObserver: null,
      failed: false,
      generation: 0,
      played: false,
      status: 'static'
    }))
    .filter(state => state.parts.length);

  function setStatus(state, status) {
    state.status = status;
    state.artwork.dataset.motionState = status;
  }

  function cancel(state) {
    state.generation++;
    state.animations.forEach(animation => {
      animation.onfinish = null;
      animation.cancel();
    });
    state.animations = [];
  }

  function prepare(state) {
    cancel(state);
    // Do not create paused, transparent effects while waiting for visibility.
    // This also keeps full-page captures, resized previews and short viewports readable.
    setStatus(state, 'ready');
  }

  function play(state) {
    if (state.status !== 'ready' || preference.matches) return;
    state.played = true;
    setStatus(state, 'playing');
    const generation = state.generation;
    let remaining = state.parts.length;
    try {
      // No opacity dip or jump backwards on a card that is already visible.
      // Only small internal details move; the canvas and dividers stay still.
      state.parts.forEach(({ element, from, delay, duration, origin }) => {
        const animation = element.animate([
          { transform: 'none', transformOrigin: origin, offset: 0 },
          { transform: from, transformOrigin: origin, offset: .35 },
          { transform: 'none', transformOrigin: origin, offset: 1 }
        ], { duration, delay, easing, fill: 'none' });
        state.animations.push(animation);
        animation.onfinish = () => {
          if (state.generation !== generation || --remaining) return;
          cancel(state);
          setStatus(state, 'complete');
          state.cueObserver?.disconnect();
          visibilityObserver.unobserve(state.media);
        };
      });
    } catch {
      // Animation support must never prevent the artwork from being displayed.
      cancel(state);
      setStatus(state, 'static');
      state.failed = true;
      state.cueObserver?.disconnect();
      visibilityObserver.unobserve(state.media);
    }
  }

  const byMedia = new Map(artworks.map(state => [state.media, state]));
  const visibilityObserver = new IntersectionObserver(entries => {
    if (preference.matches) return;
    entries.forEach(entry => {
      const state = byMedia.get(entry.target);
      if (!entry.isIntersecting && state.status === 'playing') {
        cancel(state);
        setStatus(state, 'complete');
        state.cueObserver?.disconnect();
        visibilityObserver.unobserve(state.media);
      }
    });
  }, { root: document, threshold: 0 });

  function configureCues() {
    const viewport = document.documentElement.clientHeight;
    // An explicit document root keeps cues in this viewport, including scaled
    // QA iframes. An implicit root uses the outer page's viewport and margins.
    // Read only when layout changes; IntersectionObserver handles scrolling.
    const cues = artworks.map(state => {
      const held = state.row.hasAttribute('data-scroll-hold') && state.content;
      const target = held ? state.content : state.media;
      const height = target.getBoundingClientRect().height;
      const pinTop = held ? parseFloat(getComputedStyle(state.content).top) : 0;
      return {
        state, target, held,
        bottom: held ? Math.max(0, viewport - pinTop - height - 1) : 0,
        threshold: held ? 1 : Math.min(.65, viewport * .6 / Math.max(1, height))
      };
    });
    cues.forEach(({ state, target, held, bottom, threshold }) => {
      state.cueObserver?.disconnect();
      state.cueObserver = null;
      if (preference.matches || state.failed || state.played) return;
      state.artwork.dataset.motionCue = held ? 'hold' : 'visible';
      state.cueObserver = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= threshold)) play(state);
      }, { root: document, rootMargin: `0px 0px -${bottom}px 0px`, threshold });
      state.cueObserver.observe(target);
    });
  }

  function syncPreference() {
    visibilityObserver.disconnect();
    artworks.forEach(state => {
      state.cueObserver?.disconnect();
      if (preference.matches) {
        cancel(state);
        setStatus(state, 'reduced');
      } else if (state.played && !state.failed) {
        cancel(state);
        setStatus(state, 'complete');
      } else if (state.failed) {
        setStatus(state, 'static');
      } else {
        prepare(state);
        visibilityObserver.observe(state.media);
      }
    });
    configureCues();
  }

  addEventListener('features:layout', configureCues);
  preference.addEventListener('change', syncPreference);
  syncPreference();
})();
