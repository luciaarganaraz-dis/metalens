/* Give each feature a short reading pause using native sticky positioning.
   Normal wheel, touch and keyboard scrolling remain under the reader's control. */
(() => {
  const rows = [...document.querySelectorAll('.feature-row')].map(row => ({
    row,
    content: row.querySelector('.feature-row__content')
  })).filter(item => item.content);
  if (!rows.length || !CSS.supports('position', 'sticky')) return;

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const layout = document.querySelector('.features__layout');
  let frame = 0;

  function fit() {
    frame = 0;
    const viewport = document.documentElement.clientHeight;
    const width = document.documentElement.clientWidth;
    const mobile = width < 600;
    const wide = width >= 1600;
    // Batch geometry reads before changing any row's scroll distance.
    const sizes = rows.map(({ row, content }) => {
      const height = content.getBoundingClientRect().height;
      const style = getComputedStyle(row);
      const paddingTop = parseFloat(style.paddingTop);
      const padding = paddingTop + parseFloat(style.paddingBottom);
      const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      return { row, height, paddingTop, padding, border };
    });
    let navTop = null;
    sizes.forEach(({ row, height, paddingTop, padding, border }, i) => {
      // The mobile layout flows continuously with a fixed gap between modules.
      // Never pin a step that cannot be read in full on a short or zoomed viewport.
      const fits = !mobile && !preference.matches && height > 0 && height + 48 <= viewport;
      if (fits) {
        const hold = Math.min(400, Math.max(200, viewport * .45));
        const centeredTop = (viewport - height) / 2;
        const top = Math.max(24, wide ? centeredTop : Math.min(96, centeredTop));
        // Match the menu cue to the start of this step's reading pause.
        if (wide) {
          row.style.setProperty('--feature-reading-line', `${top - paddingTop}px`);
          if (i === 0) navTop = top;
        } else row.style.removeProperty('--feature-reading-line');
        row.style.setProperty('--feature-track-height', `${height + padding + border + hold}px`);
        row.style.setProperty('--feature-pin-top', `${top}px`);
        row.setAttribute('data-scroll-hold', '');
      } else {
        row.removeAttribute('data-scroll-hold');
        row.style.removeProperty('--feature-reading-line');
        row.style.removeProperty('--feature-track-height');
        row.style.removeProperty('--feature-pin-top');
      }
    });
    if (layout) {
      if (navTop !== null) layout.style.setProperty('--feature-nav-top', `${navTop}px`);
      else layout.style.removeProperty('--feature-nav-top');
    }
    // Recalculate the highlighted menu item after a resize or preference change.
    dispatchEvent(new Event('features:layout'));
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(fit);
  }

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(schedule);
    rows.forEach(({ content }) => observer.observe(content));
  }
  addEventListener('resize', schedule);
  preference.addEventListener('change', schedule);
  document.fonts.ready.then(schedule);
  schedule();
})();
