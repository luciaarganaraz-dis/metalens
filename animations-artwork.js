/* Parallax stays on the native scroll timeline; pop entrances below also
   work in browsers without scroll-driven animations. */
(() => {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const nativeParallax = typeof CSS !== 'undefined'
    && CSS.supports('animation-timeline', 'view()')
    && CSS.supports('animation-range', 'cover 20% cover 80%');
  const panels = [...document.querySelectorAll('.feature-row__media [data-artwork]')];
  const syncMode = () => panels.forEach(panel => {
    panel.dataset.motionState = preference.matches ? 'reduced' : nativeParallax ? 'parallax' : 'static';
  });
  preference.addEventListener('change', syncMode);
  syncMode();
})();

/* Assemble the feature components in order. Entrance uses scale while
   scroll parallax owns transform, so cards retain both effects. */
(() => {
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const sequences = {
    assistant: ['editor', 'hero-content-everyone'],
    simulate: ['before-and-after-preview', 'before', 'after', 'share-preview', 'discard-all', 'publish'],
    collections: ['job-openings', 'events', 'products'],
    forms: ['submission', 'add-form', 'export-csv'],
    analytics: ['visits', 'overview', 'personas', 'main-goal', 'rewrite-idea'],
    profiles: ['editing-canvas', 'audience-menu']
  };
  Object.entries(sequences).forEach(([name, layers]) => {
    const artwork = document.querySelector(`.feature-row__media [data-artwork="${name}"]`);
    if (!artwork) return;
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const parts = layers.map(layer => artwork.querySelector(`[data-layer="${layer}"]`)).filter(Boolean);
    if (!parts.length) return;
    parts.forEach(part => part.setAttribute('data-entrance-item', ''));
    const media = artwork.closest('.feature-row__media');
    let index = 0;
    let animation = null;
    let played = false;
    let observer = null;
    let threshold = .65;

    function finish(state = 'complete') {
      if (animation) {
        animation.onfinish = null;
        animation.cancel();
        animation = null;
      }
      artwork.dataset.entranceState = state;
      observer?.disconnect();
      artwork.dispatchEvent(new Event('artwork:entrance-complete'));
    }

    function revealNext() {
      if (animation || artwork.dataset.entranceState !== 'playing') return;
      if (index === parts.length) {
        finish();
        return;
      }
      const part = parts[index];
      try {
        const frames = [
          { opacity: 0, scale: '.9', offset: 0, easing: 'cubic-bezier(.16, 1, .3, 1)' },
          { opacity: 1, scale: '1.035', offset: .65, easing: 'cubic-bezier(.4, 0, .2, 1)' },
          { opacity: 1, scale: '1', offset: 1 }
        ];
        const current = part.animate(frames, {
          duration: 300,
          easing: 'linear',
          fill: 'both'
        });
        animation = current;
        current.onfinish = () => {
          if (animation !== current) return;
          part.classList.add('is-revealed');
          current.onfinish = null;
          current.cancel();
          animation = null;
          index++;
          revealNext();
        };
      } catch {
        // A missing animation API must never leave an empty illustration.
        finish('static');
      }
    }

    function onVisibility(entries) {
      for (const entry of entries) {
        if (preference.matches) continue;
        const state = artwork.dataset.entranceState;
        if (entry.isIntersecting && entry.intersectionRatio >= threshold
          && (!played || state === 'paused')) {
          played = true;
          artwork.dataset.entranceState = 'playing';
          if (animation) animation.play();
          else revealNext();
        } else if (!entry.isIntersecting && state === 'playing') {
          artwork.dataset.entranceState = 'paused';
          animation?.pause();
        }
      }
    }

    function watchVisibility() {
      if (['complete', 'reduced', 'static'].includes(artwork.dataset.entranceState)) return;
      observer?.disconnect();
      // Short viewports must still be able to trigger a tall illustration.
      // Measure only on layout changes; IntersectionObserver handles scrolling.
      threshold = Math.min(.65, document.documentElement.clientHeight * .6
        / Math.max(1, media.getBoundingClientRect().height));
      observer = new IntersectionObserver(onVisibility, { root: document, threshold: [0, threshold] });
      observer.observe(media);
    }

    function syncPreference() {
      if (preference.matches) finish('reduced');
      else if (played) finish();
      else {
        artwork.dataset.entranceState = 'ready';
        watchVisibility();
      }
    }
    addEventListener('features:layout', watchVisibility);
    preference.addEventListener('change', syncPreference);
    syncPreference();
  });
})();

/* Assistant writes its headline once it is readable. Character opacity keeps
   the final line lengths in place and leaves the parent parallax untouched. */
(() => {
  const artwork = document.querySelector('.feature-row__media [data-artwork="assistant"]');
  const headline = artwork?.querySelector('[data-layer="headline"]');
  if (!headline || !('IntersectionObserver' in window)) return;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const lines = [...headline.querySelectorAll('p')];
  const characters = [];
  let played = false;
  let next = 0;
  let timer = 0;
  let readable = false;

  lines.forEach((line, lineIndex) => {
    const text = Array.from(line.textContent);
    line.replaceChildren(...text.map((character, characterIndex) => {
      const span = document.createElement('span');
      span.className = 'art-assistant__character';
      span.textContent = character;
      // Keep the cursor on the last letter during the line break and finish.
      // Spaces are quicker; no random timing or competing selection animation.
      const lastInLine = characterIndex === text.length - 1;
      const hold = lastInLine ? (lineIndex === lines.length - 1 ? 180 : 150)
        : character === ' ' ? 24 : 42;
      characters.push({ span, hold });
      return span;
    }));
  });

  function finish() {
    clearTimeout(timer);
    characters[next - 1]?.span.classList.remove('is-cursor');
    played = true;
    artwork.dataset.typingState = preference.matches ? 'reduced' : 'complete';
    observer.disconnect();
  }

  // One clock reveals one glyph per tick. Never race a completion timeout
  // against separate CSS animations: even a delayed frame must keep the order.
  function writeNext() {
    if (preference.matches || artwork.dataset.typingState !== 'typing') return;
    characters[next - 1]?.span.classList.remove('is-cursor');
    if (next === characters.length) {
      finish();
      return;
    }
    const { span, hold } = characters[next++];
    span.classList.add('is-written', 'is-cursor');
    timer = setTimeout(writeNext, hold);
  }

  function startWhenReady() {
    if (preference.matches || !readable) return;
    const entrance = artwork.dataset.entranceState;
    if (entrance && !['complete', 'reduced', 'static'].includes(entrance)) return;
    if (!played || artwork.dataset.typingState === 'paused') {
      played = true;
      artwork.dataset.typingState = 'typing';
      timer = setTimeout(writeNext, characters[next - 1]?.hold ?? 100);
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (preference.matches) continue;
      readable = entry.isIntersecting && entry.intersectionRatio >= .8;
      startWhenReady();
      if (!entry.isIntersecting && artwork.dataset.typingState === 'typing') {
        clearTimeout(timer);
        artwork.dataset.typingState = 'paused';
      }
    }
  }, { root: document, threshold: [0, .8] });
  artwork.addEventListener('artwork:entrance-complete', startWhenReady);

  function syncPreference() {
    if (preference.matches || played) finish();
    else {
      artwork.dataset.typingState = 'ready';
      observer.observe(headline);
    }
  }
  preference.addEventListener('change', syncPreference);
  syncPreference();
})();
