(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Year and clock */
  $$('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
  const clock = $('[data-clock]');
  if (clock) {
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
    const tick = () => { clock.textContent = `${fmt.format(new Date())} IST`; };
    tick();
    setInterval(tick, 15000);
  }

  /* Theme toggle: system default, remembered once chosen */
  const toggle = $('[data-theme-toggle]');
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const label = () => toggle && toggle.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme');
  label();
  toggle?.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    label();
  });

  /* Index: filters and search */
  const rows = $$('.row');
  const tools = $('[data-tools]');
  const search = $('[data-search]');
  const empty = $('[data-empty]');
  let filter = 'all';

  if (tools && rows.length) {
    tools.hidden = false;
    const counts = { all: rows.length };
    rows.forEach(r => { counts[r.dataset.cat] = (counts[r.dataset.cat] || 0) + 1; });
    $$('[data-count]', tools).forEach(el => { el.textContent = counts[el.dataset.count] || 0; });

    const apply = () => {
      const q = (search.value || '').trim().toLowerCase();
      let shown = 0;
      rows.forEach(r => {
        const text = $('summary', r).textContent.toLowerCase();
        const ok = (filter === 'all' || r.dataset.cat === filter) && (!q || text.includes(q));
        r.hidden = !ok;
        if (ok) shown++;
      });
      empty.hidden = shown > 0;
    };

    $$('[data-filter]', tools).forEach(btn => btn.addEventListener('click', () => {
      filter = btn.dataset.filter;
      $$('[data-filter]', tools).forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      apply();
    }));
    search.addEventListener('input', apply);
    search.addEventListener('keydown', e => {
      if (e.key === 'Escape') { search.value = ''; apply(); search.blur(); }
    });
    $('[data-reset]')?.addEventListener('click', () => {
      search.value = '';
      filter = 'all';
      $$('[data-filter]', tools).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === 'all')));
      apply();
      search.focus();
    });
    document.addEventListener('keydown', e => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        search.focus();
      }
    });
  }

  /* Floating screenshot preview on hover, fine pointers only */
  const peek = $('[data-peek]');
  const peekImg = $('[data-peek-img]');
  if (peek && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let x = 0, y = 0, raf = 0, active = null;
    const place = () => {
      raf = 0;
      const w = peek.offsetWidth, h = peek.offsetHeight;
      const px = Math.min(x + 24, innerWidth - w - 16);
      const py = Math.min(Math.max(y - h / 2, 72), innerHeight - h - 16);
      peek.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${active ? 1 : .94})`;
    };
    const hide = () => { active = null; peek.classList.remove('on'); };
    rows.filter(r => r.dataset.preview).forEach(r => {
      const s = $('summary', r);
      s.addEventListener('pointerenter', e => {
        if (r.open) return;
        active = r;
        if (peekImg.getAttribute('src') !== r.dataset.preview) peekImg.src = r.dataset.preview;
        x = e.clientX; y = e.clientY;
        place();
        peek.classList.add('on');
      });
      s.addEventListener('pointermove', e => {
        x = e.clientX; y = e.clientY;
        if (!raf) raf = requestAnimationFrame(place);
      });
      s.addEventListener('pointerleave', hide);
      r.addEventListener('toggle', () => { if (r.open) hide(); });
    });
    addEventListener('scroll', hide, { passive: true });
  }

  /* Open a row when the page is linked to it, and keep one open at a time on small screens */
  rows.forEach(r => r.addEventListener('toggle', () => {
    if (!r.open || innerWidth > 760) return;
    rows.forEach(o => { if (o !== r) o.open = false; });
    const top = r.getBoundingClientRect().top;
    if (top < 60) r.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  }));

  /* Section-aware navigation */
  const links = $$('.bar nav a[href^="#"]');
  const sections = links.map(a => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(a => {
          if (a.getAttribute('href') === `#${entry.target.id}`) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => io.observe(s));
  }

  /* Recently pushed, refreshed from GitHub when available */
  const list = $('[data-activity]');
  const source = $('[data-activity-source]');
  if (list && 'fetch' in window) {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 6000);
    fetch('https://api.github.com/users/tanmayhutt/repos?sort=pushed&per_page=12', { signal: ctrl.signal, headers: { Accept: 'application/vnd.github+json' } })
      .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(repos => {
        const own = repos.filter(r => !r.fork && r.name !== 'tanmayhutt.github.io').slice(0, 5);
        if (own.length < 3) return;
        const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
        list.replaceChildren(...own.map(r => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = r.html_url; a.target = '_blank'; a.rel = 'noopener';
          const b = document.createElement('b'); b.textContent = r.name;
          const t = document.createElement('time'); t.dateTime = r.pushed_at; t.textContent = day.format(new Date(r.pushed_at));
          a.append(b, t); li.append(a);
          return li;
        }));
        if (source) source.textContent = 'live from GitHub';
      })
      .catch(() => {});
  }
})();
