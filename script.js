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
    // Bold each glyph by smearing it one cell to the right, so stems are two pixels wide.
    const glyph = ch => (FONT[ch] || FONT[' ']).map(r => [...r + '0'].map((b, i) => (b === '1' || r[i - 1] === '1') ? '1' : '0').join(''));
    const lineWidth = s => [...s].reduce((w, ch) => w + glyph(ch)[0].length + 1, 0) - 1;
    cols = Math.max(...lines.map(lineWidth)) + 2;
    rows = lines.length * 8 + 1;
    const lit = new Set();
    lines.forEach((line, li) => {
      let x = 1;
      [...line].forEach(ch => {
        const g = glyph(ch);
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

  // Square pixels that nearly touch, so the name reads as a solid pixel typeface.
  const draw = now => {
    raf = 0;
    if (!start) start = now;
    const t = (now - start) / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const gap = Math.max(1, cell * 0.12);
    const s = cell - gap;
    const reach = cell * 5;
    let busy = false;
    for (const c of cells) {
      const x0 = c.x * cell + gap / 2, y0 = c.y * cell + gap / 2;
      const cx = x0 + s / 2, cy = y0 + s / 2;
      // Power-on sweep from left to right on first paint.
      const reveal = reduceMotion ? 1 : Math.min(1, Math.max(0, t * 1.8 - c.x / cols));
      if (reveal < 1) busy = true;
      const d = Math.hypot(cx - mx, cy - my);
      const near = d < reach ? 1 - d / reach : 0;
      if (c.on) {
        ctx.globalAlpha = reveal;
        ctx.fillStyle = near > 0.15 ? COLORS[(c.x + c.y) % COLORS.length] : '#f1ede4';
        ctx.fillRect(x0, y0, s, s);
      } else {
        ctx.globalAlpha = 0.045 + near * 0.22;
        ctx.fillStyle = near > 0 ? '#ff5a2a' : '#f1ede4';
        ctx.fillRect(x0, y0, s, s);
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
})();
