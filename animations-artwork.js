/* Feature artwork entrances. Artwork is visible by default; only animate on entry.
   Replay only after the entire illustration leaves the viewport. */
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
      layer('editor', move(0, 12, .98)),
      layer('toolbar', move(0, -4), 100, 380),
      layer('headline', move(0, 5), 180, 480),
      layer('selection', 'scaleX(.08)', 400, 560, '0% 50%')
    ],
    simulate: [
      layer('preview', move(0, 16, .975)),
      layer('publish-actions', move(0, -6), 140, 440),
      layer('before', move(-7, 0), 290, 420),
      layer('after', move(7, 0, .95), 400, 500)
    ],
    collections: [
      layer('job-openings', move(0, 32, .94), 0, 680),
      layer('events', move(0, -32, .94), 90, 680),
      layer('products', move(0, 10, .92), 180, 720)
    ],
    forms: [
      layer('submission', move(0, 16, .975), 0, 640),
      layer('add-form', move(12, 3, .94), 300, 480),
      layer('export-csv', move(12, 3, .94), 420, 480)
    ],
    analytics: [
      layer('visits', move(0, 12, .98), 0, 560),
      ...Array.from({ length: 10 }, (_, i) =>
        layer(`day-${i + 1}`, 'scaleY(.08)', 200 + i * 32, 520, '50% 100%')),
      layer('main-goal', move(14, 10, .94), 480, 560),
      layer('rewrite-idea', move(0, -12, .94), 600, 560)
    ],
    profiles: [
      layer('editing-canvas', move(0, 12, .98)),
      layer('audience-menu', move(0, -5, .92), 300, 460, '100% 0%'),
      layer('everyone-2', move(4, 0), 360, 340),
      layer('current-student', move(4, 0), 420, 340),
      layer('employer', move(4, 0), 480, 340)
    ]
  };

  const artworks = [...document.querySelectorAll('.feature-row__media [data-artwork]')]
    .map(artwork => ({
      artwork,
      media: artwork.closest('.feature-row__media'),
      parts: (sequences[artwork.dataset.artwork] || []).map(part => ({
        ...part, element: artwork.querySelector(part.selector)
      })).filter(part => part.element),
      animations: [],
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
      state.parts.forEach(({ element, from, delay, duration, origin }) => {
        const animation = element.animate([
          { opacity: .65, transform: from, transformOrigin: origin },
          { opacity: 1, transform: 'none', transformOrigin: origin }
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
      observer.unobserve(state.media);
    }
  }

  const byMedia = new Map(artworks.map(state => [state.media, state]));
  const observer = new IntersectionObserver(entries => {
    if (preference.matches) return;
    entries.forEach(entry => {
      const state = byMedia.get(entry.target);
      if (entry.isIntersecting) play(state);
      else if (!entry.isIntersecting && state.status !== 'ready') prepare(state);
    });
  }, { threshold: 0 });

  function syncPreference() {
    observer.disconnect();
    artworks.forEach(state => {
      if (preference.matches) {
        cancel(state);
        setStatus(state, 'reduced');
      } else {
        prepare(state);
        observer.observe(state.media);
      }
    });
  }

  preference.addEventListener('change', syncPreference);
  syncPreference();
})();
