const mounted = new WeakMap();

// The section a link leads to if it is on this page. Accepts #work, /#work and full addresses.
function findSection(link, find) {
  const here = link.getAttribute('href').startsWith('#')
    || link.origin + link.pathname === location.origin + location.pathname;
  const id = here && link.hash.slice(1);
  if (!id) return null;
  try {
    return find(id) || find(decodeURIComponent(id));
  } catch {
    return null; // A stray % is not a valid address.
  }
}

// One step up, out of a shadow root too.
const parentOf = element => element.parentElement || element.getRootNode().host;

// The ancestor of the opening section with the longest scroll. Null stands for the window.
function findScroller(hero) {
  const page = document.documentElement;
  const bodyScrolls = getComputedStyle(page).overflowY !== 'visible';
  let scroller = null;
  let longest = page.scrollHeight - innerHeight;
  for (let element = parentOf(hero); element && element !== page; element = parentOf(element)) {
    if (element === document.body && !bodyScrolls) continue;
    const length = element.scrollHeight - element.clientHeight;
    if (length <= longest || !/auto|scroll/.test(getComputedStyle(element).overflowY)) continue;
    scroller = element;
    longest = length;
  }
  return scroller;
}

// A sticky element reports where it is stuck. Let it return to its place for one measurement, before any paint.
function unstick(elements) {
  const seen = new Set();
  const undo = [];
  function release(element) {
    if (!element || seen.has(element)) return;
    seen.add(element);
    release(parentOf(element));
    if (getComputedStyle(element).position !== 'sticky') return;
    const { style } = element;
    const before = [style.getPropertyValue('position'), style.getPropertyPriority('position')];
    const styled = element.hasAttribute('style');
    style.setProperty('position', 'static', 'important');
    undo.push(() => {
      style.setProperty('position', ...before);
      // Asking first makes Chrome and WebKit write the pending style="" that has to go.
      if (!styled && element.hasAttribute('style')) element.removeAttribute('style');
    });
  }
  elements.forEach(release);
  return () => undo.forEach(restore => restore());
}

export function mountMorphDock(root) {
  if (mounted.has(root)) return mounted.get(root);
  const action = root.querySelector('[data-action]');
  const menu = root.querySelector('nav');
  const links = [...root.querySelectorAll('nav a[href]')];
  if (!action || !links.length) {
    throw new Error('Provide a data-action link and a nav with section links.');
  }

  // Inside a shadow root the sections, the scroll events and the focused element belong to that root.
  const scope = () => root.getRootNode();
  const find = id => scope().getElementById?.(id) || document.getElementById(id);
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
  let hero, sections, scroller, top, height, total, end, picked, atEnd, fresh;
  let stops = [];
  const watched = new Set();
  const resize = new ResizeObserver(refresh);
  const arrivals = new MutationObserver(refresh);

  // Sections can appear, leave or be replaced while the dock stays. Without them it hides and waits.
  function locate() {
    hero = find(root.dataset.hero);
    sections = links.map(link => findSection(link, find));
    const found = new Set([hero, ...sections].filter(Boolean));
    for (const element of watched) if (!found.has(element)) resize.unobserve(element);
    for (const element of found) {
      if (watched.has(element)) continue;
      resize.observe(element);
      fresh = true;
    }
    watched.clear();
    found.forEach(element => watched.add(element));

    const waiting = root.dataset.phase === 'waiting';
    if (hero && sections.some(Boolean)) {
      if (waiting) root.dataset.phase = 'action';
      arrivals.disconnect();
      return true;
    }
    if (!waiting) {
      if (root.isConnected) {
        console.warn('Morph Dock is hidden until the page has its data-hero section and a linked section.');
      }
      root.dataset.phase = 'waiting';
      action.inert = menu.inert = true;
      active?.removeAttribute('aria-current');
      active = expanded = undefined;
      for (const tree of [document, scope()]) arrivals.observe(tree, { childList: true, subtree: true });
    }
    return false;
  }

  function update() {
    frame = 0;
    // With body{height:100%} nothing resizes when content grows, only the scroll length changes.
    if (!dirty && (scroller || document.documentElement).scrollHeight !== total) dirty = true;
    if (dirty && !locate()) return;
    if (dirty) scroller = findScroller(hero);
    const y = scroller ? scroller.scrollTop : window.scrollY;
    const view = scroller ? scroller.clientHeight : innerHeight;
    total = (scroller || document.documentElement).scrollHeight;
    end = total - view;
    if (dirty) {
      const restick = unstick([hero, ...sections]);
      const start = y - (scroller ? scroller.getBoundingClientRect().top : 0);
      const value = getComputedStyle(scroller || document.documentElement).scrollPaddingTop;
      const padding = (parseFloat(value) || 0) * (value.endsWith('%') ? view / 100 : 1);
      const rect = hero.getBoundingClientRect();
      top = start + rect.top;
      height = Math.max(1, rect.height);
      stops = sections.flatMap((section, index) => {
        if (!section || !links[index].offsetWidth || !section.getClientRects().length) return [];
        const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
        return [{ link: links[index], y: start + section.getBoundingClientRect().top - margin - padding }];
      }).sort((a, b) => a.y - b.y);
      restick();
      if (fresh) pick(location.hash);
      fresh = false;
    }

    const bottom = end > 0 && y >= end - 1;
    if (atEnd && !bottom) picked = null;
    atEnd = bottom;
    const line = y + view * .34;
    const current = bottom ? stops.find(stop => stop.link === picked) || stops.at(-1) : stops.findLast(stop => stop.y <= line) || stops[0];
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
    const focus = scope().activeElement;
    root.dataset.phase = show ? 'menu' : 'action';
    menu.inert = !show;
    action.inert = show;
    if (show && action.contains(focus)) {
      for (const link of [menu.querySelector('[data-focus]'), active, ...links]) {
        link?.focus({ preventScroll: true });
        if (link && scope().activeElement === link) break; // A hidden link cannot take focus.
      }
    } else if (!show && menu.contains(focus)) {
      action.focus({ preventScroll: true });
    }
  }

  function schedule() {
    if (!frame && !events.signal.aborted) frame = requestAnimationFrame(update);
  }
  // Short closing sections cannot reach the top of the screen. At the end of the page the chosen one wins.
  function pick(hash) {
    const stop = hash && stops.find(({ link }) => link.hash === hash);
    if (stop?.y >= end - 1) picked = stop.link;
    else if (stop) drop();
    schedule();
  }
  // Until the end is reached, another choice or the reader's own scrolling cancels it.
  function drop() {
    if (!atEnd) picked = null;
  }
  function refresh() {
    dirty = true;
    schedule();
  }
  function onScroll({ target }) {
    if (target !== (scroller || document) && target.contains(hero)) dirty = true;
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
  for (const element of [document.body, menu, ...links]) resize.observe(element);
  const themes = new MutationObserver(syncTheme);
  themes.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  for (const tree of [document, scope()]) {
    tree.addEventListener('scroll', onScroll, { ...options, capture: true, passive: true });
  }
  root.addEventListener('click', event => pick(event.target.closest('a')?.hash), options);
  window.addEventListener('hashchange', () => pick(location.hash), options);
  for (const type of ['wheel', 'touchmove']) window.addEventListener(type, drop, { ...options, passive: true });
  window.addEventListener('resize', refresh, options);
  window.addEventListener('pageshow', refresh, options);
  window.addEventListener('focus', syncTheme, options);
  document.addEventListener('visibilitychange', syncTheme, options);
  document.fonts?.ready.then(refresh);

  function unmount() {
    events.abort();
    resize.disconnect();
    arrivals.disconnect();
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
