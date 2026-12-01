/* Layered feature demos play when the step reaches its reading pause.
   Artwork stays visible while waiting. Replay only after it leaves the viewport. */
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
      layer('editor', move(0, 8, .99), 0, 700),
      layer('headline', move(0, 10), 160, 650),
      layer('first-line-selected', 'scaleX(.04)', 480, 650, '0% 50%'),
      layer('second-line-selected', 'scaleX(.04)', 660, 650, '0% 50%'),
      layer('headline-focus-underline', 'scaleX(.04)', 820, 500, '0% 50%')
    ],
    simulate: [
      layer('preview', move(0, 18, .96), 0, 760),
      layer('before', move(-10, 0), 260, 500),
      layer('after', move(10, 0, .92), 520, 650),
      layer('publish-actions', move(0, -8), 700, 500)
    ],
    collections: [
      layer('job-openings', move(0, 44, .92), 0, 900),
      layer('events', move(0, -44, .92), 120, 900),
      layer('products', move(0, 8, .9), 300, 900)
    ],
    forms: [
      layer('submission', move(0, 16, .97), 0, 700),
      layer('add-form', move(-20, 0, .9), 500, 550),
      layer('export-csv', move(-20, 0, .9), 680, 550)
    ],
    analytics: [
      layer('visits', move(0, 10, .98), 0, 600),
      ...Array.from({ length: 10 }, (_, i) =>
        layer(`day-${i + 1}`, 'scaleY(.08)', 260 + i * 40, 650, '50% 100%')),
      layer('main-goal', move(18, 12, .92), 760, 600),
      layer('rewrite-idea', move(0, -14, .92), 900, 600)
    ],
    profiles: [
      layer('editing-canvas', move(0, 8, .99), 0, 700),
      layer('audience-menu', move(0, -8, .9), 460, 560, '100% 0%'),
      layer('everyone-2', move(5, 0), 600, 360),
      layer('current-student', move(5, 0), 720, 360),
      layer('employer', move(5, 0), 840, 360)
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
    setStatus(state, 'playing');
    const generation = state.generation;
    let remaining = state.parts.length;
    try {
      // Preserve authored translucency, especially the Assistant text selection.
      const parts = state.parts.map(part => ({
        ...part, opacity: parseFloat(getComputedStyle(part.element).opacity)
      }));
      parts.forEach(({ element, from, delay, duration, origin, opacity }) => {
        const animation = element.animate([
          { opacity: opacity * .65, transform: from, transformOrigin: origin },
          { opacity, transform: 'none', transformOrigin: origin }
        ], { duration, delay, easing, fill: 'backwards' });
        state.animations.push(animation);
        animation.onfinish = () => {
          if (state.generation !== generation || --remaining) return;
          cancel(state);
          setStatus(state, 'complete');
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
      if (!entry.isIntersecting && state.status !== 'ready' && !state.failed) prepare(state);
    });
  }, { threshold: 0 });

  function configureCues() {
    const viewport = document.documentElement.clientHeight;
    // Read only when layout changes; IntersectionObserver handles the scroll position.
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
      if (preference.matches || state.failed) return;
      state.artwork.dataset.motionCue = held ? 'hold' : 'visible';
      state.cueObserver = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= threshold)) play(state);
      }, { rootMargin: `0px 0px -${bottom}px 0px`, threshold });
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
