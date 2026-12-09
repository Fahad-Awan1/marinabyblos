import { gsap } from './gsap.js';

/*
 * The first-look poster of the intro, shown where the curtain used to open (after the "Coming soon" rings,
 * before the teaser). In the site's own blue and sand, two versions chosen by the URL:
 *   ribbon  (default): COMING and SOON either side of a card that wipes through the new lobby,
 *           the sand ribbon flowing behind with the news running along it, the other new spaces at the side
 *   collage (?intro=collage): the photos are dealt around SOMETHING NEW IS COMING, the italic word rolls
 * src/js/intro.js mounts it, plays it and stops it; "Enter the hotel site" and the logo leave for the site.
 * Styles: src/styles/intro-poster.css.
 */
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

const splitInto = (el) => {
  el.innerHTML = [...el.textContent].map((c) => (c === ' ' ? '<span class="ip-sp"></span>' : `<span class="ip-ch"><span>${c}</span></span>`)).join('');
};
// the intro's own Skip button sits top right, so the bar holds only the logo (and the ribbon's clock)
const topBar = (middle = '') => `<header class="ip-top">
    <a class="ip-home" href="/" aria-label="Marina Byblos Hotel, enter the site"><span class="logo-img" role="img" aria-label="Marina Byblos Hotel"></span></a>
    ${middle}
  </header>`;
const enterBtn = '<button class="btn btn--dark ip-go ip-enter" type="button">Enter the hotel site <span class="arrow" aria-hidden="true"></span></button>';
const cursorEl = (label = '') => `<div class="ip-cur" aria-hidden="true"><div class="ip-cur__dot">${label ? `<b>${label}</b>` : ''}</div></div>`;


/* ---------------------------------------------------------------- ribbon */
const NEWS = 'Coming soon ✦ A reimagined lobby ✦ A coffee shop of our own ✦ Co-working on the first floor ✦ And more on the way ✦ ';
const NEWS_N = 3;   // enough to cover the ribbon while it runs; every glyph is laid out again each frame
const BASE = [[-120, 760], [220, 420], [420, 860], [760, 560], [1240, 40], [1720, 380]];   // the site's ribbon, in its 1600 x 900 frame
const VIEWS = [
  { src: '/img/lobby-new-1.jpg', name: 'Reception', alt: 'The new reception' },
  { src: '/img/lobby-new-2.jpg', name: 'The lounge', alt: 'The new lobby lounge' },
  { src: '/img/lobby-new-3.jpg', name: 'The library', alt: 'The new library' },
];

function ribbon(el, life) {
  el.innerHTML = `<div class="ip ipw">
    ${topBar('<p class="ipw-clock" aria-label="Local time in Dubai Marina"><i></i>Dubai Marina <b>--:--</b></p>')}
    <p class="ip-eyebrow ipw-eyebrow">Marina Byblos Hotel, Dubai Marina</p>
    <svg class="ipw-rib" aria-hidden="true">
      <path id="ipw-rib-path" class="ipw-rib__band"/>
      <text class="ipw-rib__text" dominant-baseline="central"><textPath href="#ipw-rib-path">${NEWS.repeat(NEWS_N)}</textPath></text>
    </svg>
    <h1 class="ipw-h1" aria-label="Coming soon"><span class="ipw-word ipw-word--l" aria-hidden="true">Coming</span><span class="ipw-word ipw-word--r" aria-hidden="true">Soon</span></h1>
    <aside class="ipw-also" aria-label="Also on the way">
      <p class="ip-eyebrow">Also on the way</p>
      <div class="ipw-also__row">
        <figure><div class="ipw-ph"><img src="/img/coming-coffee.jpg" alt="The coffee shop being planned"></div><figcaption>Coffee shop<span>Ground floor</span></figcaption></figure>
        <figure><div class="ipw-ph"><img src="/img/coming-cowork.jpg" alt="The co-working space being planned"></div><figcaption>Co-working<span>First floor</span></figcaption></figure>
      </div>
    </aside>
    <div class="ipw-look" role="button" tabindex="0" aria-label="Next view of the new lobby">
      ${VIEWS.map((v) => `<img src="${v.src}" alt="${v.alt}">`).join('')}
      <div class="ipw-look__cap">
        <div class="ipw-look__name"><span>${VIEWS[0].name}</span></div>
        <div class="ipw-look__right"><em>first look</em><div class="ipw-look__count"><span>01 / 0${VIEWS.length}</span></div></div>
      </div>
      <div class="ipw-look__bar"><i></i></div>
    </div>
    <div class="ipw-bottom">
      <p>The lobby is being reimagined. A coffee shop of our own and a refreshed co-working floor follow.</p>
      ${enterBtn}
    </div>
    ${cursorEl('Next')}
  </div>`;
  const $ = (s) => el.querySelector(s), $$ = (s) => [...el.querySelectorAll(s)];

  // Dubai local time
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', minute: '2-digit' });
  const clock = $('.ipw-clock b');
  const tick = () => { clock.textContent = fmt.format(new Date()); };
  tick(); life.interval(tick, 10000);

  $$('.ipw-word').forEach(splitInto);

  // the ribbon, drawn in screen pixels so the words on it are never stretched
  const path = $('#ipw-rib-path'), tp = $('.ipw-rib textPath'), ribText = $('.ipw-rib__text');
  const lookEl = $('.ipw-look'), soonEl = $('.ipw-word--r');
  let W, H, yMap = (y) => y * H / 900;
  const ribD = (t) => {
    const sx = W / 1600, sy = H / 900;
    const wave = [[26, .5, 0], [40, .42, 1], [36, .37, 2], [30, .45, 3], [44, .33, 4], [28, .4, 5]];
    const P = BASE.map(([x, y], i) => [x * sx, yMap(y) + wave[i][0] * Math.sin(t * wave[i][1] + wave[i][2]) * sy]);
    return `M${P[0]}C${P[1]} ${P[2]} ${P[3]}S${P[4]} ${P[5]}`;
  };
  let flowT = 0;
  const size = () => {
    W = innerWidth; H = innerHeight;
    const sw = Math.max(34, Math.min(70, 58 * Math.min(W / 1600, H / 900) * 1.15));
    path.setAttribute('stroke-width', sw);
    ribText.setAttribute('font-size', (sw * .36).toFixed(1));
    // on phones the ribbon runs from the middle of COMING down to just above "Also on the way" (or the
    // paragraph), so it shows between the words and the card and beside SOON, but never crosses the text below
    if (W < 760) {
      const wordL = $('.ipw-word--l'), also = $('.ipw-also');
      const below = also.offsetParent ? also : $('.ipw-bottom');
      const top = wordL.offsetTop + wordL.offsetHeight * .5, bot = below.offsetTop - sw * .6;
      yMap = (y) => top + (y - 40) / 820 * (bot - top);
    } else yMap = (y) => y * H / 900;
    path.setAttribute('d', ribD(flowT));
  };
  size();
  life.on(window, 'resize', size);

  const imgs = $$('.ipw-look img');
  const nameBox = $('.ipw-look__name'), countBox = $('.ipw-look__count'), bar = $('.ipw-look__bar i');
  imgs.forEach((im, k) => gsap.set(im, { zIndex: k ? 1 : 2, clipPath: k ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 0% 0%)' }));
  gsap.set(ribText, { opacity: 0 });

  // the opening, once
  let len = path.getTotalLength();
  gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' }, paused: true })
    .to(path, { strokeDashoffset: 0, duration: 2.2, ease: 'power3.inOut' }, 0)
    .fromTo(lookEl, { clipPath: 'inset(38% 34% 38% 34% round 28px)', scale: .86 }, { clipPath: 'inset(0% 0% 0% 0% round 28px)', scale: 1, duration: 1.6 }, .35)
    .fromTo(imgs[0], { scale: 1.35 }, { scale: 1, duration: 2.2 }, .35)
    .from($$('.ipw-word--l .ip-ch > span'), { yPercent: 110, duration: 1.2, stagger: .05 }, .55)
    .from($$('.ipw-word--r .ip-ch > span'), { yPercent: 110, duration: 1.2, stagger: .06 }, .8)
    .from($$('.ipw-look__cap > *'), { y: 24, opacity: 0, duration: 1, stagger: .1 }, 1.3)
    .from($('.ipw-also'), { y: 30, opacity: 0, duration: 1.2 }, 1.1)   // the panel and its photos come in together
    .from($$('.ipw-also figure'), { y: 40, rotation: (i) => (i ? 6 : -6), duration: 1.4, stagger: .12 }, 1.2)
    .from([...$$('.ip-eyebrow'), $('.ipw-clock'), ...$$('.ipw-bottom > *')], { y: 16, opacity: 0, duration: 1, stagger: .08 }, 1.4)
    .add(() => { gsap.set(path, { strokeDasharray: 'none' }); startFlow(); runBar(); }, 2.3)
    .add(() => breathe(), 2.8)
    .to(ribText, { opacity: 1, duration: 1.2, ease: 'power2.out' }, 2.3);
  life.tween(intro);

  // the ribbon keeps flowing, the news runs along it
  let unit = 0;
  function startFlow() {
    let offset = 0;
    life.ticker((time, dt) => {
      flowT += Math.min(dt, 100) / 1000;
      path.setAttribute('d', ribD(flowT));
      offset -= Math.min(dt, 100) * .045;
      if (unit && -offset > unit) offset += unit;
      tp.setAttribute('startOffset', offset.toFixed(1));
    });
  }

  // the views: each wipes up over the last, the caption rolls, the bar fills
  let cur = 0, busy = false, barTween;
  const roll = (box, text) => {
    const old = box.firstElementChild;
    const nu = document.createElement('span'); nu.textContent = text; box.append(nu);
    gsap.set(nu, { position: 'absolute', left: 0, right: 0, top: 0, yPercent: 105 });
    gsap.to(old, { yPercent: -105, duration: .8, ease: 'expo.inOut', onComplete: () => old.remove() });
    gsap.to(nu, { yPercent: 0, duration: .8, ease: 'expo.inOut', onComplete: () => gsap.set(nu, { position: 'relative', clearProps: 'left,right,top' }) });
  };
  function next() {
    if (busy || !life.alive) return; busy = true;
    const prev = imgs[cur]; cur = (cur + 1) % imgs.length; const im = imgs[cur];
    imgs.forEach((x) => gsap.set(x, { zIndex: x === prev ? 2 : 1 }));
    gsap.set(im, { zIndex: 3, clipPath: 'inset(100% 0% 0% 0%)', scale: 1.25 });
    gsap.to(im, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut' });
    gsap.to(im, { scale: 1, duration: 2, ease: 'expo.out' });
    gsap.to(prev, { scale: 1.12, duration: 1.3, ease: 'expo.inOut', onComplete: () => { gsap.set(prev, { scale: 1, clipPath: 'inset(100% 0% 0% 0%)' }); busy = false; } });
    roll(nameBox, VIEWS[cur].name);
    roll(countBox, `0${cur + 1} / 0${VIEWS.length}`);
    runBar();
  }
  function runBar() {
    barTween?.kill();
    barTween = life.tween(gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 5, ease: 'none', onComplete: next }));
  }
  lookEl.addEventListener('click', next);
  lookEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });

  // the side photos keep a slow breath of their own, from the moment their entrance has finished
  // (started any earlier, it would take their entrance's tilted starting pose as its rest)
  const breathe = () => $$('.ipw-also figure').forEach((f, i) => life.tween(gsap.to(f, { y: i ? 6 : -6, rotation: i ? 1 : -1, duration: 4 + i, ease: 'sine.inOut', yoyo: true, repeat: -1 })));

  // depth: the card tilts toward the mouse, the words and side photos drift; the dot says "Next" over the card
  const cursor = $('.ip-cur');
  if (fine) {
    gsap.set(lookEl, { transformPerspective: 1400 });
    const q = (t, p, d) => gsap.quickTo(t, p, { duration: d, ease: 'power3' });
    const rx = q(lookEl, 'rotationX', .9), ry = q(lookEl, 'rotationY', .9);
    const wl = q($('.ipw-word--l'), 'x', 1.2), wr = q(soonEl, 'x', 1.2);
    const ax = q($('.ipw-also__row'), 'x', 1.4), ay = q($('.ipw-also__row'), 'y', 1.4);
    const cx = q(cursor, 'x', .35), cy = q(cursor, 'y', .35);
    life.on(window, 'pointermove', (e) => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      ry(x * 9); rx(-y * 7); wl(-x * 40); wr(x * 40); ax(-x * 22); ay(-y * 16);
      cx(e.clientX); cy(e.clientY);
    });
    lookEl.addEventListener('pointerenter', () => cursor.classList.add('is-label'));
    lookEl.addEventListener('pointerleave', () => cursor.classList.remove('is-label'));
    $$('a, button, .ipw-also figure').forEach((a) => {
      a.addEventListener('pointerenter', () => cursor.classList.add('is-link'));
      a.addEventListener('pointerleave', () => cursor.classList.remove('is-link'));
    });
  } else cursor.remove();

  return {
    prepare() { size(); len = path.getTotalLength(); unit = tp.getComputedTextLength() / NEWS_N; gsap.set(path, { strokeDasharray: len, strokeDashoffset: len }); },
    play() { intro.play(); },
  };
}

/* ---------------------------------------------------------------- collage */
const TILES = [
  { k: 1.3, src: '/img/lobby-new-2.jpg', alt: 'The new lobby lounge', t: 'The lobby', s: 'Reimagined' },
  { k: .8, src: '/img/coming-coffee.jpg', alt: 'The coffee shop being planned', t: 'Coffee shop', s: 'Ground floor' },
  { k: 1, src: '/img/photos_hotel_exterior_png-720x405-q78.webp', alt: 'The hotel tower on Dubai Marina', t: 'The hotel', s: 'Dubai Marina' },
  { k: 1.6, src: '/img/lobby-new-1.jpg', alt: 'The new reception', t: 'Reception', s: 'New look' },
  { k: .9, src: '/img/coming-cowork.jpg', alt: 'The co-working space being planned', t: 'Co-working', s: 'First floor' },
  { k: 1.2, src: '/img/photos_coffee_breakfast_png-520x650-q78.webp', alt: 'A cappuccino', t: 'And more', s: 'On the way' },
];
const WORDS = ['new', 'fresh', 'special'];

function collage(el, life) {
  el.innerHTML = `<div class="ip ipv">
    ${topBar()}
    <div class="ipv-head">
      <p class="ip-eyebrow" data-in>Coming soon</p>
      <h1 class="ip-display" aria-label="Something new is coming">
        <span class="ipv-row" data-split aria-hidden="true">Something</span>
        <span class="ipv-row ipv-row--mid" aria-hidden="true">
          <span class="ipv-wordbox"><span class="ipv-swap"><em>${WORDS[0]}</em></span>
          <svg class="ipv-ring" viewBox="0 0 300 50" preserveAspectRatio="none"><path d="M196 9 C 150 -2, 40 2, 14 16 C -6 28, 30 46, 150 46 C 260 46, 300 30, 286 16 C 274 5, 230 3, 170 6"/></svg></span>
        </span>
        <span class="ipv-row" data-split aria-hidden="true">is coming</span>
      </h1>
      <p data-in>A reimagined lobby, a coffee shop of our own on the ground floor and a refreshed co-working space on the first. More to follow.</p>
      <div data-in>${enterBtn}</div>
    </div>
    ${TILES.map((t, i) => `<figure class="tile ipv-t${i + 1}" data-k="${t.k}"><div class="ipv-float"><div class="ipv-ph"><img src="${t.src}" alt="${t.alt}"></div><figcaption>${t.t} <span>${t.s}</span></figcaption></div></figure>`).join('')}
    ${cursorEl()}
  </div>`;
  const $ = (s) => el.querySelector(s), $$ = (s) => [...el.querySelectorAll(s)];

  $$('[data-split]').forEach(splitInto);
  const tiles = $$('.tile');
  const ring = $('.ipv-ring path'), ringSvg = $('.ipv-ring'), swap = $('.ipv-swap');
  // the ring is stretched to the word, so measure its length on screen each time it is drawn
  const ringBase = ring.getTotalLength();
  const ringLen = () => { const b = ringSvg.getBoundingClientRect(); return Math.ceil(ringBase * Math.max(b.width / 300, b.height / 50) * 1.15) || 1200; };
  const drawRing = (dur = 1.3) => { const L = ringLen(); life.tween(gsap.fromTo(ring, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: dur, ease: 'power2.inOut' })); };
  gsap.set(ring, { strokeDasharray: 4000, strokeDashoffset: 4000 });

  // the opening: photos dealt from the middle, then the title
  const intro = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
  const deal = () => tiles.forEach((t, i) => {
    const r = t.getBoundingClientRect();
    if (!r.width) return;   // hidden on phones
    const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
    intro.fromTo(t.querySelector('.ipv-float'),
      { x: dx, y: dy, rotation: gsap.utils.random(-18, 18), scale: .55, opacity: 0 },
      { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, duration: 1.8 }, .15 + i * .09);
  });
  gsap.set($$('.ipv-float'), { opacity: 0 });
  intro
    .from($$('[data-split] .ip-ch > span'), { yPercent: 112, duration: 1.2, stagger: .035 }, .55)
    .from($('.ipv-swap em'), { yPercent: 105, duration: 1.2 }, .8)
    .add(() => drawRing(1.4), 1.3)
    .from($$('[data-in]'), { y: 16, opacity: 0, duration: 1, stagger: .1 }, 1.1)
    .add(() => { floatAll(); life.delay(3.2, step); }, 2.2);
  life.tween(intro);

  // afterwards: every photo floats on its own slow breath
  const floatAll = () => tiles.forEach((t) => life.tween(gsap.to(t.querySelector('.ipv-float'), {
    y: gsap.utils.random(-12, 12), rotation: gsap.utils.random(-1.4, 1.4), duration: gsap.utils.random(3.2, 5.2), ease: 'sine.inOut', yoyo: true, repeat: -1,
  })));

  // the italic word rolls: new, fresh, special
  let w = 0;
  function step() {
    w = (w + 1) % WORDS.length;
    const old = swap.querySelector('em');
    const nu = document.createElement('em'); nu.textContent = WORDS[w];
    gsap.set(nu, { position: 'absolute', left: 0, top: 0, yPercent: 105 });
    swap.append(nu);
    const fromW = swap.offsetWidth; gsap.set(nu, { position: 'static' }); const toW = nu.offsetWidth; gsap.set(nu, { position: 'absolute' });
    gsap.fromTo(swap, { width: fromW }, { width: toW, duration: .9, ease: 'expo.inOut' });
    gsap.to(old, { yPercent: -105, duration: .9, ease: 'expo.inOut', onComplete: () => old.remove() });
    gsap.to(nu, { yPercent: 0, duration: .9, ease: 'expo.inOut', onComplete: () => { gsap.set(nu, { position: 'static' }); gsap.set(swap, { clearProps: 'width' }); } });
    life.delay(.95, () => drawRing(1.1));
    life.delay(3.2, step);
  }

  // depth: photos lean away from the mouse, nearer ones more
  const cursor = $('.ip-cur');
  if (fine) {
    const movers = tiles.map((t) => ({ k: +t.dataset.k, x: gsap.quickTo(t, 'x', { duration: 1.1, ease: 'power3' }), y: gsap.quickTo(t, 'y', { duration: 1.1, ease: 'power3' }) }));
    const cx = gsap.quickTo(cursor, 'x', { duration: .3, ease: 'power3' }), cy = gsap.quickTo(cursor, 'y', { duration: .3, ease: 'power3' });
    life.on(window, 'pointermove', (e) => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      movers.forEach((m) => { m.x(-x * 34 * m.k); m.y(-y * 26 * m.k); });
      cx(e.clientX); cy(e.clientY);
    });
    $$('a, button, .tile').forEach((a) => {
      a.addEventListener('pointerenter', () => cursor.classList.add('is-link'));
      a.addEventListener('pointerleave', () => cursor.classList.remove('is-link'));
    });
  } else cursor.remove();

  let dealt = false;
  return {
    prepare() { if (!dealt) { dealt = true; deal(); } },
    play() { this.prepare(); intro.play(); },
  };
}

/* ---------------------------------------------------------------- shared */
/** The photos a poster shows, so the intro can wait for them before it opens. */
export const posterImages = (kind) => (kind === 'collage' ? TILES.map((t) => t.src) : [...VIEWS.map((v) => v.src), '/img/coming-coffee.jpg', '/img/coming-cowork.jpg']);

/** Builds the poster into box (hidden until the intro shows it). prepare() measures it (call before it moves),
 *  play() starts its entrance, stop() ends all its motion. */
export function mountPoster(box, kind, onEnter) {
  const stops = [];
  const life = {
    alive: true,
    on(t, type, fn) { t.addEventListener(type, fn); stops.push(() => t.removeEventListener(type, fn)); },
    interval(fn, ms) { const id = setInterval(fn, ms); stops.push(() => clearInterval(id)); },
    ticker(fn) { gsap.ticker.add(fn); stops.push(() => gsap.ticker.remove(fn)); },
    tween(t) { stops.push(() => t.kill()); return t; },
    delay(s, fn) { const d = gsap.delayedCall(s, () => { if (life.alive) fn(); }); stops.push(() => d.kill()); return d; },
  };
  const scene = (kind === 'collage' ? collage : ribbon)(box, life);
  box.querySelectorAll('.ip-enter, .ip-home').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); onEnter(); }));
  return {
    prepare: () => { if (life.alive) scene.prepare(); },
    play: () => { if (life.alive) scene.play(); },
    stop() {
      if (!life.alive) return;
      life.alive = false;
      stops.forEach((f) => f());
      gsap.killTweensOf(box.querySelectorAll('*'));
    },
  };
}
