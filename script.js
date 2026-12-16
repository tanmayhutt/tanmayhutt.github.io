(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Clock */
  const clock = document.querySelector('[data-clock]');
  if (clock) {
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
    const tick = () => { clock.textContent = `${fmt.format(new Date())} IST`; };
    tick();
    setInterval(tick, 15000);
  }

  /* Mark the nav link for the section in view */
  const navLinks = [...document.querySelectorAll('.bar nav a[href^="#"]')];
  const targets = navLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && targets.length) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      const link = navLinks.find(a => a.getAttribute('href') === `#${e.target.id}`);
      if (link) e.isIntersecting ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current');
    }), { rootMargin: '-40% 0px -55% 0px' });
    targets.forEach(t => io.observe(t));
  }

  /* LED name board */
  const canvas = document.querySelector('[data-led]');
  const heading = document.querySelector('.name-text');
  if (!canvas || !heading || !canvas.getContext) return;

  // 5 x 7 glyphs, one string per row, drawn for this site.
  const FONT = {
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
    Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    ' ': ['000', '000', '000', '000', '000', '000', '000'],
  };
  const COLORS = ['#ff5a2a', '#ffb020', '#3ddc97'];
  const ctx = canvas.getContext('2d');
  let cells = [], cols = 0, rows = 0, cell = 0, dpr = 1, mx = -1e4, my = -1e4, raf = 0, start = 0;

  // Lay the words out on one line when wide enough, two lines otherwise.
  const layout = () => {
    const words = heading.textContent.trim().toUpperCase().split(/\s+/);
    const wide = canvas.parentElement.clientWidth > 640;
    const lines = wide ? [words.join(' ')] : words;
    const lineWidth = s => [...s].reduce((w, ch) => w + (FONT[ch] || FONT[' '])[0].length + 1, 0) - 1;
    cols = Math.max(...lines.map(lineWidth)) + 2;
    rows = lines.length * 8 + 1;
    const lit = new Set();
    lines.forEach((line, li) => {
      let x = 1;
      [...line].forEach(ch => {
        const g = FONT[ch] || FONT[' '];
        g.forEach((r, y) => [...r].forEach((bit, dx) => { if (bit === '1') lit.add(`${x + dx},${1 + li * 8 + y}`); }));
        x += g[0].length + 1;
      });
    });
    cells = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      cells.push({ x, y, on: lit.has(`${x},${y}`), wave: Math.random() * 6.28 });
    }
  };

  const size = () => {
    layout();
    dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.parentElement.clientWidth;
    cell = w / cols;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(cell * rows * dpr);
    canvas.style.height = `${cell * rows}px`;
    draw(performance.now());
  };

  const draw = now => {
    raf = 0;
    if (!start) start = now;
    const t = (now - start) / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const r = cell * 0.36;
    const reach = cell * 6;
    let busy = false;
    for (const c of cells) {
      const cx = (c.x + 0.5) * cell, cy = (c.y + 0.5) * cell;
      // Power-on sweep from left to right on first paint.
      const reveal = reduceMotion ? 1 : Math.min(1, Math.max(0, t * 1.6 - c.x / cols));
      if (reveal < 1) busy = true;
      const d = Math.hypot(cx - mx, cy - my);
      const near = d < reach ? 1 - d / reach : 0;
      if (c.on) {
        ctx.fillStyle = near > 0.05 ? COLORS[(c.x + c.y) % COLORS.length] : '#ecebe6';
        ctx.globalAlpha = (0.88 + 0.12 * Math.sin(t * 2 + c.wave) * (reduceMotion ? 0 : 1)) * reveal;
        if (near > 0.05) { ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = cell * near; }
        ctx.beginPath();
        ctx.arc(cx, cy, r * (1 + near * 0.25), 0, 6.283);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = near > 0 ? '#ff5a2a' : '#ecebe6';
        ctx.globalAlpha = 0.07 + near * 0.28;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.62, 0, 6.283);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (busy && !reduceMotion) schedule();
  };

  const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };

  root.classList.add('led-ready');
  size();
  new ResizeObserver(() => size()).observe(canvas.parentElement);

  if (matchMedia('(hover: hover)').matches) {
    canvas.addEventListener('pointermove', e => {
      const b = canvas.getBoundingClientRect();
      mx = e.clientX - b.left; my = e.clientY - b.top;
      schedule();
    });
    canvas.addEventListener('pointerleave', () => { mx = my = -1e4; schedule(); });
  }
  // A slow shimmer while the board is on screen, skipped for reduced motion.
  if (!reduceMotion && 'IntersectionObserver' in window) {
    let visible = false, timer = 0;
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      clearInterval(timer);
      if (visible) timer = setInterval(schedule, 120);
    }).observe(canvas);
  }
})();
