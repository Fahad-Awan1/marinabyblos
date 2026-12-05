import { reduceMotion } from './gsap.js';

/*
 * The intro (replaces the old sunrise loader): the page opens in the dark, a torch hunts
 * for the arch door (the bowl of the Leyen mark), the door opens by itself, a sun rises
 * and "Something new is coming" turns into "rising". Then "Enter the hotel site" closes
 * an iris onto the real site. A slim reminder bar stays on top afterwards.
 * Plays once per visit (sessionStorage), and is skipped with reduced motion.
 */
const KEY = 'mbh-intro';
const RAYS = 'M678.3 481.4L426.2 399.6M696.4 445.8L482.1 290M724.8 417.4L569 203.1M760.4 399.3L678.6 147.2M800 393L800 128M839.6 399.3L921.4 147.2M875.2 417.4L1031 203.1M903.6 445.8L1117.9 290M921.7 481.4L1173.8 399.6';
const DOME = 'M672 540V521A128 128 0 0 1 928 521V540H883V521A83 83 0 0 0 717 521V540Z';
const BODY = 'M407 500H717V540H407ZM883 500H1193V540H883ZM407 595H717A83 83 0 0 0 883 595H1193A393 393 0 0 1 407 595ZM438.2 625H691.1A113 113 0 0 0 908.9 625H1161.8A363 363 0 0 1 438.2 625Z';
const mark = (w, h) => `<svg class="mark" ${w ? `style="width:${w}px;height:${h}px" ` : ''}viewBox="400 120 800 875" aria-hidden="true"><path class="mark__rays" d="${RAYS}"/><path class="mark__sun" d="${DOME}"/><path class="mark__body" fill-rule="evenodd" d="${BODY}"/></svg>`;
// the new lobby, from the hotel: the arched shelves first (they echo the door), then the lounge, then reception
const LOBBY = [
  { src: '/img/lobby-new-3.jpg', pos: '50% 50%' },
  { src: '/img/lobby-new-2.jpg', pos: '42% 50%' },
  { src: '/img/lobby-new-1.jpg', pos: '72% 50%' },
];
const SLIDE_MS = 3800;
const slides = (cls) => LOBBY.map((s, i) => `<img class="${cls} in-slide${i ? '' : ' is-on'}" src="${s.src}" style="object-position:${s.pos}" alt="" width="1280" height="853">`).join('');

const grid = () => `
  <div class="in-grid">
    <div class="in-floor"></div>
    <header class="in-hd"><div class="in-lockup">${mark(34, 37)}<span><span class="wordmark" style="width:96px"></span><small>Hotel</small></span></div></header>
    <div class="in-door">
      <div class="in-sun"></div>
      <div class="in-arch">
        ${slides('in-base')}
        <div class="in-peek">${slides('')}</div>
        <div class="in-leaf in-leaf--l">${mark()}<i></i></div>
        <div class="in-leaf in-leaf--r">${mark()}<i></i></div>
      </div>
      <button class="in-doorhit" type="button" aria-label="Open the door"></button>
    </div>
    <section class="in-copy">
      <span class="in-pill">Coming soon</span>
      <h1>Something new is <span class="in-swap"><span class="in-coming">coming</span><span class="in-rising">rising</span></span></h1>
      <p class="in-sub">Our lobby is being reimagined. Leyen Hotel, Dubai Marina.</p>
      <p class="in-hint">Move your light. Find the door.</p>
    </section>
  </div>`;

const showBar = () => {
  const bar = document.querySelector('.bar');
  if (!bar) return;
  const unit = '<span>Our lobby is being reimagined<i>✦</i></span><span>Something new is coming soon<i>✦</i></span><span>Leyen Hotel · Dubai Marina<i>✦</i></span>';
  bar.innerHTML = `<div class="bar__row">${unit.repeat(8)}</div>`;
  document.documentElement.classList.add('has-bar');
  requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('is-on')));
};

export function runIntro() {
  const el = document.querySelector('.intro');
  const returning = document.documentElement.classList.contains('is-returning');
  if (!el || returning || reduceMotion) {
    el?.remove();
    showBar();
    return Promise.resolve({ quick: true });
  }

  el.innerHTML = `
    <div class="in-warm"></div><div class="in-burst"></div><div class="in-glow"></div>
    <div class="in-layer in-dark" aria-hidden="true">${grid()}</div>
    <div class="in-layer in-lit">${grid()}</div>
    <button class="in-skip" type="button">Open the door</button>
    <div class="in-cursor" aria-hidden="true"></div>
    <button class="in-enter" type="button">Enter the hotel site <b>→</b></button>`;
  const dark = el.querySelector('.in-dark'), lit = el.querySelector('.in-lit');
  dark.querySelectorAll('button').forEach((n) => { n.tabIndex = -1; });

  return new Promise((resolve) => {
    const door = lit.querySelector('.in-door'), arch = lit.querySelector('.in-arch');
    const skip = el.querySelector('.in-skip'), enter = el.querySelector('.in-enter'), cursor = el.querySelector('.in-cursor');
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let opened = false, openedAt = 0, pressed = false, last = -1e9, dwell = 0, done = false, raf = 0;
    let tx = innerWidth * .5, ty = innerHeight * .6, x = tx, y = ty, r = 240;
    let tgt = { x: 0, y: 0, b: 6, lx: 0, ly: 0 }, cur = { x: 0, y: 0, b: 6, lx: 0, ly: 0 }, lensReady = false, lensLast = -1e9;

    // behind the open door the lobby photos crossfade, the blurred base and the sharp lens in step
    const groups = [arch.querySelectorAll(':scope > .in-slide'), arch.querySelectorAll('.in-peek .in-slide')];
    let slide = 0, slideTimer = 0;
    const nextSlide = () => {
      slide = (slide + 1) % LOBBY.length;
      groups.forEach((g) => g.forEach((img, i) => img.classList.toggle('is-on', i === slide)));
    };
    const open = () => {
      if (opened) return; opened = true; openedAt = performance.now(); el.classList.add('is-open');
      setTimeout(() => { if (!done) slideTimer = setInterval(nextSlide, SLIDE_MS); }, 2600);   // first change once the sun is up
    };
    lit.querySelector('.in-doorhit').addEventListener('click', open);
    skip.addEventListener('click', open);

    const set = (cx, cy) => { tx = cx; ty = cy; last = performance.now(); el.classList.add('has-pointer'); };
    const onMove = (e) => {
      if (e.pointerType === 'mouse' || pressed) set(e.clientX, e.clientY);
      if (opened) {   // once open, a lens near the pointer peeks into the lobby
        const dr = door.getBoundingClientRect(), a = arch.getBoundingClientRect();
        const dx = (e.clientX - (dr.left + dr.width / 2)) / innerWidth, dy = (e.clientY - (dr.top + dr.height / 2)) / innerHeight, dist = Math.min(1, Math.hypot(dx, dy) * 2.2);
        tgt = { x: dx * -26, y: dy * -18, b: 4.5 + dist * 3.5, lx: clamp(e.clientX - a.left, 26, a.width - 26), ly: clamp(e.clientY - a.top, 26, a.height - 26) };
        lensLast = performance.now();
      }
    };
    const onDown = (e) => { pressed = true; set(e.clientX, e.clientY); };
    const onUp = () => { pressed = false; };
    addEventListener('pointermove', onMove); addEventListener('pointerdown', onDown); addEventListener('pointerup', onUp);

    const leave = () => {
      if (done) return; done = true;
      el.classList.add('is-leaving');
      setTimeout(() => resolve({ quick: false }), 450);       // the hero starts its entrance while the iris closes
      setTimeout(() => {
        cancelAnimationFrame(raf); clearInterval(slideTimer);
        removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown); removeEventListener('pointerup', onUp);
        el.remove();
        try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* storage blocked */ }
        showBar();
      }, 1150);
    };
    enter.addEventListener('click', leave);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && opened) leave(); });

    (function frame(t) {
      if (!opened) {
        // the torch wanders, then (after ~3 s) goes to the door by itself; a visitor's own mouse takes over
        if (t > 3300 && t - last > 2800) { const dr = door.getBoundingClientRect(); tx = dr.left + dr.width / 2; ty = dr.top + dr.height * .55; el.classList.add('has-pointer'); last = t - 2700; }
        else if (t - last > 2800) { const a = t / 3300; tx = innerWidth * (.5 + Math.sin(a) * .3); ty = innerHeight * (.52 + Math.sin(a * 1.7) * .2); el.classList.remove('has-pointer'); }
        x += (tx - x) * .09; y += (ty - y) * .09;
        el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px');
        const dr = door.getBoundingClientRect(), near = x > dr.left && x < dr.right && y > dr.top && y < dr.bottom;
        el.classList.toggle('near-door', near);
        if (near && el.classList.contains('has-pointer')) { dwell += 16; if (dwell > 700) open(); } else dwell = 0;
        const base = Math.min(innerWidth, innerHeight) * .27 + 90, flick = Math.sin(t / 140) * 4 + Math.sin(t / 53) * 2;
        r += (((pressed ? base * 1.5 : base) + flick) - r) * .07;
        cursor.style.transform = `translate(${tx}px, ${ty}px)`;
      } else {
        const grow = clamp((t - openedAt - 500) / 1800, 0, 1);
        r += (Math.max(innerWidth, innerHeight) * 1.7 - r) * (.02 + grow * .06);
        const a = arch.getBoundingClientRect();
        if (!lensReady) { cur.lx = a.width / 2; cur.ly = a.height * .55; lensReady = true; }
        if (t - lensLast > 2500) { const s = t / 2300; tgt = { x: Math.sin(s * .8) * 12, y: Math.cos(s * .6) * 8, b: 6 + Math.sin(s * .5) * 1.5, lx: a.width * (.5 + Math.sin(s) * .28), ly: a.height * (.54 + Math.sin(s * 1.35) * .25) }; }
        for (const k of ['x', 'y', 'b']) cur[k] += (tgt[k] - cur[k]) * .06;
        cur.lx += (tgt.lx - cur.lx) * .08; cur.ly += (tgt.ly - cur.ly) * .08;
        door.style.setProperty('--px', cur.x + 'px'); door.style.setProperty('--py', cur.y + 'px'); door.style.setProperty('--blur', cur.b + 'px');
        door.style.setProperty('--lx', cur.lx + 'px'); door.style.setProperty('--ly', cur.ly + 'px');
        door.style.setProperty('--pr', Math.min(a.width * (innerWidth < 640 ? .36 : .27), 150) * (1 + Math.sin(t / 900) * .05) + 'px');
      }
      el.style.setProperty('--r', r + 'px');
      raf = requestAnimationFrame(frame);
    })(0);
  });
}
