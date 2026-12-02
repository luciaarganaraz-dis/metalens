/* Give each feature a brief reading pause using native sticky positioning.
   Normal wheel, touch and keyboard scrolling remain under the reader's control. */
(() => {
  const rows = [...document.querySelectorAll('.feature-row')].map(row => ({
    row,
    content: row.querySelector('.feature-row__content')
  })).filter(item => item.content);
  if (!rows.length || !CSS.supports('position', 'sticky')) return;

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const section = document.querySelector('.features');
  const heading = section?.querySelector('.features__intro');
  const layout = document.querySelector('.features__layout');
  const menu = layout?.querySelector('.features__nav ol');
  let frame = 0;

  function fit() {
    frame = 0;
    const viewport = document.documentElement.clientHeight;
    const width = document.documentElement.clientWidth;
    const mobile = width < 600;
    const wide = width >= 1600;
    const headingTop = heading ? parseFloat(getComputedStyle(heading).top) || 0 : 0;
    const headingHeight = heading?.getBoundingClientRect().height || 0;
    const headingGap = layout ? parseFloat(getComputedStyle(layout).marginTop) || 0 : 0;
    const menuHeight = menu?.getBoundingClientRect().height || 0;
    const headingEdge = headingTop + headingHeight + headingGap;
    // Keep the header/menu together only when both fit. Short and zoomed
    // viewports retain the normal document flow, with every item reachable.
    const stickyHeading = width >= 1024 && headingHeight > 0 && headingEdge + menuHeight + 48 <= viewport;
    // Batch geometry reads before changing any row's scroll distance.
    const sizes = rows.map(({ row, content }) => {
      const height = content.getBoundingClientRect().height;
      const style = getComputedStyle(row);
      const paddingTop = parseFloat(style.paddingTop);
      const padding = paddingTop + parseFloat(style.paddingBottom);
      const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      return { row, height, paddingTop, padding, border };
    });
    section?.toggleAttribute('data-sticky-heading', stickyHeading);
    let navTop = null;
    sizes.forEach(({ row, height, paddingTop, padding, border }, i) => {
      // The mobile layout flows continuously with a fixed gap between modules.
      // Never pin a step that cannot be read in full on a short or zoomed viewport.
      const centeredTop = (viewport - height) / 2;
      const top = stickyHeading
        ? headingEdge + Math.min(paddingTop, viewport - headingEdge - menuHeight - 24)
        : Math.max(24, wide ? centeredTop : Math.min(96, centeredTop));
      const fits = !mobile && !preference.matches && height > 0 && top + height + 24 <= viewport;
      // Navigation and anchor links share the same reading position, including
      // rows too tall to pause beneath the persistent heading.
      if (stickyHeading || (wide && fits)) {
        row.style.setProperty('--feature-reading-line', `${top - paddingTop}px`);
        if (i === 0) navTop = top;
      } else row.style.removeProperty('--feature-reading-line');
      if (fits) {
        // A brief settle preserves the reading position without consuming
        // several wheel gestures before the next module can enter.
        const hold = Math.round(Math.min(96, Math.max(64, viewport * .07)));
        row.style.setProperty('--feature-track-height', `${height + padding + border + hold}px`);
        row.style.setProperty('--feature-pin-top', `${top}px`);
        row.setAttribute('data-scroll-hold', '');
      } else {
        row.removeAttribute('data-scroll-hold');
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
    if (heading) observer.observe(heading);
    if (menu) observer.observe(menu);
  }
  addEventListener('resize', schedule);
  preference.addEventListener('change', schedule);
  document.fonts.ready.then(schedule);
  schedule();
})();
