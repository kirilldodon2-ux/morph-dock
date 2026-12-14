const mounted = new WeakMap();

export function mountMorphDock(root) {
  if (mounted.has(root)) return mounted.get(root);
  const action = root.querySelector('[data-action]');
  const menu = root.querySelector('nav');
  const links = [...root.querySelectorAll('nav a[href]')];
  const sections = links.map(link => {
    if (!link.getAttribute('href').startsWith('#')) return null;
    return document.getElementById(decodeURIComponent(link.hash.slice(1)));
  });
  const hero = document.getElementById(root.dataset.hero);
  if (!action || !hero || !sections.some(Boolean)) {
    throw new Error('Provide a data-action link, data-hero ID and at least one valid section link.');
  }

  const original = links.map(link => link.getAttribute('aria-current'));
  const inert = [action.inert, menu.inert];
  const events = new AbortController();
  const options = { signal: events.signal };
  const indicator = document.createElement('span');
  indicator.className = 'md-marker';
  indicator.setAttribute('aria-hidden', 'true');
  menu.prepend(indicator);
  links.forEach(link => link.removeAttribute('aria-current'));

  let frame, timer, active, expanded;
  let dirty = true;
  let top, height, stops;

  function update() {
    frame = 0;
    const y = window.scrollY;
    if (dirty) {
      const rect = hero.getBoundingClientRect();
      top = rect.top + y;
      height = Math.max(1, rect.height);
      stops = sections.flatMap((section, index) => {
        if (!section || !links[index].offsetWidth || !section.getClientRects().length) return [];
        const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
        return [{ link: links[index], y: y + section.getBoundingClientRect().top - margin }];
      }).sort((a, b) => a.y - b.y);
    }

    const bottom = y + innerHeight >= document.documentElement.scrollHeight - 1;
    const line = y + innerHeight * .34;
    const current = bottom ? stops.at(-1) : stops.findLast(stop => stop.y <= line) || stops[0];
    const next = current?.link;
    if (next !== active || dirty) {
      active?.removeAttribute('aria-current');
      active = next;
      indicator.hidden = !active;
      if (active) {
        active.setAttribute('aria-current', 'location');
        indicator.style.width = active.offsetWidth + 'px';
        indicator.style.height = active.offsetHeight + 'px';
        indicator.style.transform = 'translate(' + active.offsetLeft + 'px,' + active.offsetTop + 'px)';
      }
      dirty = false;
    }

    const show = (y - top) / height >= (expanded ? .31 : .40);
    if (show === expanded) return;
    expanded = show;
    const focus = document.activeElement;
    root.dataset.phase = show ? 'menu' : 'action';
    menu.inert = !show;
    action.inert = show;
    if (show && action.contains(focus)) {
      (menu.querySelector('[data-focus]') || active || links[0]).focus({ preventScroll: true });
    } else if (!show && menu.contains(focus)) {
      action.focus({ preventScroll: true });
    }
  }

  function schedule() {
    if (!frame && !events.signal.aborted) frame = requestAnimationFrame(update);
  }
  function refresh() {
    dirty = true;
    schedule();
  }
  function syncTheme() {
    clearTimeout(timer);
    delete root.dataset.tone;
    if (root.dataset.theme !== 'auto') return;
    const now = new Date();
    const hour = now.getHours();
    root.dataset.tone = hour >= 8 && hour < 20 ? 'paper' : 'ink';
    const boundary = new Date(now);
    boundary.setHours(hour < 8 ? 8 : hour < 20 ? 20 : 32, 0, 0, 0);
    timer = setTimeout(syncTheme, boundary - now);
  }

  root.setAttribute('data-ready', '');
  syncTheme();
  update();
  const enable = requestAnimationFrame(() => root.setAttribute('data-motion', ''));
  const resize = new ResizeObserver(refresh);
  for (const element of [document.body, hero, menu, ...links, ...sections]) {
    if (element) resize.observe(element);
  }
  const themes = new MutationObserver(syncTheme);
  themes.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('scroll', schedule, { ...options, passive: true });
  window.addEventListener('resize', refresh, options);
  window.addEventListener('pageshow', refresh, options);
  window.addEventListener('focus', syncTheme, options);
  document.addEventListener('visibilitychange', syncTheme, options);
  document.fonts?.ready.then(refresh);

  function unmount() {
    events.abort();
    resize.disconnect();
    themes.disconnect();
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(enable);
    indicator.remove();
    for (const key of ['ready', 'phase', 'motion', 'tone']) delete root.dataset[key];
    [action.inert, menu.inert] = inert;
    links.forEach((link, index) => {
      if (original[index] === null) link.removeAttribute('aria-current');
      else link.setAttribute('aria-current', original[index]);
    });
    mounted.delete(root);
  }
  mounted.set(root, unmount);
  return unmount;
}
