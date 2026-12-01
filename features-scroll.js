/* Give each feature a short reading pause using native sticky positioning.
   Normal wheel, touch and keyboard scrolling remain under the reader's control. */
(() => {
  const rows = [...document.querySelectorAll('.feature-row')].map(row => ({
    row,
    content: row.querySelector('.feature-row__content')
  })).filter(item => item.content);
  if (!rows.length || !CSS.supports('position', 'sticky')) return;

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;

  function fit() {
    frame = 0;
    const viewport = document.documentElement.clientHeight;
    const mobile = document.documentElement.clientWidth < 600;
    // Batch geometry reads before changing any row's scroll distance.
    const sizes = rows.map(({ row, content }) => {
      const height = content.getBoundingClientRect().height;
      const style = getComputedStyle(row);
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      return { row, height, padding, border };
    });
    sizes.forEach(({ row, height, padding, border }) => {
      // The mobile layout flows continuously with a fixed gap between modules.
      // Never pin a step that cannot be read in full on a short or zoomed viewport.
      const fits = !mobile && !preference.matches && height > 0 && height + 48 <= viewport;
      if (fits) {
        const hold = Math.min(400, Math.max(200, viewport * .45));
        const top = Math.max(24, Math.min(96, (viewport - height) / 2));
        row.style.setProperty('--feature-track-height', `${height + padding + border + hold}px`);
        row.style.setProperty('--feature-pin-top', `${top}px`);
        row.setAttribute('data-scroll-hold', '');
      } else {
        row.removeAttribute('data-scroll-hold');
        row.style.removeProperty('--feature-track-height');
        row.style.removeProperty('--feature-pin-top');
      }
    });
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
