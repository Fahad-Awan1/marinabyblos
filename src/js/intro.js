import { gsap, reduceMotion } from './gsap.js';

/*
 * Intro "The Unveiling" (the hotel's lobby is being redone):
 *   1. a velvet curtain with two turning rings of words, "Stay ... tuned"
 *   2. it opens on the reception in grey, sketched over with workers: "something beautiful is being made"
 *   3. the painter's roller spreads the colour in
 *   4. lights out, a spotlight on the new lounge seats
 *   5. COMING S☉☾N (the O's are the Leyen sun and moon), "Meet our new lobby", floating polaroids, Enter
 * It plays every time the site is opened, except when arriving from another page of the site.
 * "Skip" is there from the first second. Skipped entirely with reduced motion.
 */
const RAYS = 'M678.3 481.4L426.2 399.6M696.4 445.8L482.1 290M724.8 417.4L569 203.1M760.4 399.3L678.6 147.2M800 393L800 128M839.6 399.3L921.4 147.2M875.2 417.4L1031 203.1M903.6 445.8L1117.9 290M921.7 481.4L1173.8 399.6';
const DOME = 'M672 540V521A128 128 0 0 1 928 521V540H883V521A83 83 0 0 0 717 521V540Z';
const BODY = 'M407 500H717V540H407ZM883 500H1193V540H883ZM407 595H717A83 83 0 0 0 883 595H1193A393 393 0 0 1 407 595ZM438.2 625H691.1A113 113 0 0 0 908.9 625H1161.8A363 363 0 0 1 438.2 625Z';
const mark = () => `<svg class="mark" viewBox="400 120 800 875" aria-hidden="true"><path class="mark__rays" d="${RAYS}"/><path class="mark__sun" d="${DOME}"/><path class="mark__body" fill-rule="evenodd" d="${BODY}"/></svg>`;
const IMG = (n) => `/img/lobby-new-${n}.jpg`;   // 1 reception, 2 lounge, 3 shelves
const W = 1280, H = 853;                          // the photos' size; the sketch is drawn in these units

const SKETCH = `
  <defs><filter id="iu-rough"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter></defs>
  <g filter="url(#iu-rough)" class="iu-lines">
    <path class="ln" d="M610 652 L688 330 M662 658 L738 336"/>
    <path class="ln" d="M621 607 L671 613 M633 559 L683 565 M645 510 L695 516 M657 462 L707 468 M668 413 L718 419 M680 365 L730 371"/>
    <circle class="ln" cx="716" cy="318" r="13"/>
    <path class="ln" d="M714 331 L706 388 M706 388 L684 413 M706 388 L718 419 M712 345 L748 300 M748 300 L758 284 M711 350 L690 372"/>
    <path class="ln em" d="M736 286 L776 262 M752 270 L770 246 M760 292 L790 290"/>
    <circle class="ln" cx="902" cy="398" r="13"/>
    <path class="ln" d="M901 411 L898 474 M898 474 L884 544 M898 474 L914 544 M900 428 L946 462 M900 434 L962 420"/>
    <path class="ln" d="M928 528 L1006 306"/>
    <path class="ln" d="M984 296 L1032 314" style="stroke-width:9"/>
    <path class="ln em" d="M1040 318 C1060 360 1030 400 1052 440 C1066 470 1040 500 1060 530"/>
    <path class="ln fillb" d="M944 548 L978 548 L973 580 L949 580 Z"/><path class="ln" d="M944 548 Q961 526 978 548"/>
    <path class="ln" d="M958 214 L1196 214 M958 214 L972 206 M958 214 L972 222 M1196 214 L1182 206 M1196 214 L1182 222"/>
    <circle class="ln" cx="352" cy="556" r="14"/>
    <path class="ln" d="M351 570 L348 640 M348 640 L330 704 M348 640 L366 704 M350 590 L382 578 M350 596 L318 584"/>
    <path class="ln fillb" d="M236 560 L452 590 L450 602 L234 572 Z"/>
    <path class="ln" d="M520 0 L520 160 M492 192 Q520 150 548 192 Z"/>
    <path class="ln em" d="M520 206 L520 228 M494 200 L480 214 M546 200 L560 214"/>
    <path class="ln" d="M70 318 L134 280 L198 318"/>
    <path class="ln fillb" d="M44 318 L224 318 L224 392 L44 392 Z"/>
  </g>
  <g class="iu-words">
    <text class="hand-sm" x="1048" y="200">4.2 m</text>
    <text class="hand-sm" x="56" y="346">under</text><text class="hand-sm" x="56" y="374">construction</text>
  </g>
  <g class="iu-handline">
    <text class="hand-big" x="560" y="112">something beautiful</text>
    <text class="hand-big hand-em" x="610" y="166">is being made</text>
    <path class="ln em" d="M606 182 C700 172 790 190 905 176"/>
  </g>`;

// polaroids: crops of the hotel's own photos; m = position on phones
const POLS = [
  { img: 3, pos: '52% 24%', bs: 560, x: 6, y: 36, rot: -8, d: .9, t: 'the shelves', m: [3, 42] },
  { img: 1, pos: '84% 44%', bs: 620, x: 84, y: 32, rot: 7, d: 1.3, t: 'rose gold', m: [72, 45] },
  { img: 3, pos: '46% 66%', bs: 600, x: 3, y: 62, rot: 5, d: 1.1, t: '', sm: 1 },
  { img: 2, pos: '50% 74%', bs: 520, x: 88, y: 60, rot: -6, d: .8, t: 'new seats', m: [70, 63] },
  { img: 3, pos: '52% 12%', bs: 700, x: 15, y: 77, rot: 9, d: 1.2, t: '', sm: 1 },
  { img: 1, pos: '73% 33%', bs: 700, x: 78, y: 78, rot: -4, d: 1, t: 'the light', m: [4, 65] },
];

const markup = () => `
  <div class="iu-box iu-s1">
    <img class="iu-gray" src="${IMG(1)}" alt="">
    <img class="iu-color" src="${IMG(1)}" alt="">
    <div class="iu-shade"></div>
    <svg class="iu-sketch" viewBox="0 0 ${W} ${H}" aria-hidden="true">${SKETCH}</svg>
  </div>
  <div class="iu-box iu-s2"><img src="${IMG(2)}" alt=""></div>
  <div class="iu-spot"></div><div class="iu-beam"></div>
  <div class="iu-final">
    <div class="iu-head">
      <h1 class="iu-h1" aria-label="Coming soon"><span class="w" aria-hidden="true">${[...'Coming'].map((c) => `<span class="c">${c}</span>`).join('')}</span> <span class="br"></span><span class="w" aria-hidden="true"><span class="c">S</span><span class="c o">${mark()}</span><span class="c o">${mark()}</span><span class="c">n</span></span></h1>
      <div class="iu-sub">Meet our new lobby<svg viewBox="0 0 300 22" preserveAspectRatio="none"><path d="M4 14 C80 4 160 20 296 8"/></svg></div>
      <p class="iu-meta">Leyen Hotel · Dubai Marina</p>
    </div>
    <div class="iu-pols">${POLS.map((p) => `<div class="iu-pol${p.sm ? ' hide-sm' : ''}" style="left:${innerWidth < 700 && p.m ? p.m[0] : p.x}%;top:${innerWidth < 700 && p.m ? p.m[1] : p.y}%;--rot:${p.rot}deg;--img:url(${IMG(p.img)});--pos:${p.pos};--bs:${p.bs}px"><i></i><b>${p.t}</b></div>`).join('')}</div>
    <button class="iu-enter" type="button">Enter the hotel site <b>→</b></button>
  </div>
  <div class="iu-blackout"></div>
  <div class="iu-curtain">
    <div class="iu-drape iu-drape--l"></div><div class="iu-drape iu-drape--r"></div>
    <div class="iu-pelmet"></div>
    <div class="iu-rings">
      <div class="iu-ring-wrap iu-ring-wrap--a"><div class="iu-ring" data-ring="Coming soon ✦ Coming soon ✦ "></div></div>
      <div class="iu-ring-wrap iu-ring-wrap--b"><div class="iu-ring" data-ring="Leyen ✦ Something new ✦ "></div></div>
    </div>
    <span class="iu-stay iu-stay--l">Stay</span><span class="iu-stay iu-stay--r">tuned</span>
    <div class="iu-cbrand">${mark()}<small>Leyen Hotel</small></div>
  </div>
  <div class="iu-grain"></div>
  <button class="iu-skip" type="button">Skip <b>→</b></button>`;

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
  el.innerHTML = markup();
  const $ = (s) => el.querySelector(s), $$ = (s) => [...el.querySelectorAll(s)];
  const s1 = $('.iu-s1'), s2 = $('.iu-s2'), color = $('.iu-color'), handline = $('.iu-handline');
  const polEls = $$('.iu-pol');

  // keep each photo (and the sketch drawn on it) covering the screen, centred on what matters
  const place = (box, fx, fy) => {
    const s = Math.max(innerWidth / W, innerHeight / H), w = W * s, h = H * s;
    const x = Math.min(0, Math.max(innerWidth - w, innerWidth / 2 - fx * s)), y = Math.min(0, Math.max(innerHeight - h, innerHeight / 2 - fy * s));
    Object.assign(box.style, { width: `${w}px`, height: `${h}px`, left: `${x}px`, top: `${y}px` });
    return { s, x, y };
  };
  let g1;
  const layout = () => {
    const small = innerWidth < 700;
    g1 = place(s1, small ? 790 : 640, 430);
    const g2 = place(s2, 640, small ? 620 : 560);
    handline.setAttribute('transform', small ? 'translate(170 140) scale(.78)' : '');
    const sx = g2.x + 690 * g2.s, sy = g2.y + 640 * g2.s;   // the spotlight on the cream chairs
    el.style.setProperty('--sx', `${sx}px`); el.style.setProperty('--sy', `${sy}px`);
    el.style.setProperty('--sr', `${Math.max(innerWidth, innerHeight) * (small ? .55 : .42)}px`);
    const fs = Math.max(22, Math.min(innerWidth, innerHeight) * .062);
    $$('.iu-ring').forEach((ring, k) => {
      const txt = ring.dataset.ring, n = txt.length, size = fs * (k ? .78 : 1), r = (size * .7 * n) / (2 * Math.PI);
      ring.innerHTML = [...txt].map((ch, i) => `<span style="font-size:${size}px;transform:rotateY(${(i * 360) / n}deg) translateZ(${r}px)">${ch}</span>`).join('');
    });
  };
  layout();
  addEventListener('resize', layout);

  // polaroids float, and lean away from the pointer by their depth
  let mx = 0, my = 0;
  const onMove = (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; };
  addEventListener('pointermove', onMove);
  const float = (t) => polEls.forEach((p, i) => {
    const d = POLS[i].d;
    p.style.setProperty('--mx', `${-mx * 46 * d + Math.sin(t * .8 + i) * 5}px`);
    p.style.setProperty('--my', `${-my * 36 * d + Math.cos(t * .7 + i * 1.7) * 7}px`);
  });
  gsap.ticker.add(float);

  // lines draw themselves
  const lines = $$('.iu-lines .ln, .iu-handline .ln, .iu-sub path');
  lines.forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
  const words = $$('.iu-sketch text');

  const rx = g1.x + 1008 * g1.s, ry = g1.y + 305 * g1.s;   // the roller's tip: the colour spreads from here
  const reach = Math.hypot(Math.max(rx, innerWidth - rx), Math.max(ry, innerHeight - ry));
  const O = $$('.iu-h1 .o');

  gsap.set(color, { clipPath: `circle(0px at ${rx}px ${ry}px)` });
  gsap.set(words, { clipPath: 'inset(0 100% 0 0)' });
  gsap.set(s2, { scale: 1.06 });
  gsap.set('.iu-h1 .c', { yPercent: 115 });
  gsap.set(O, { rotate: (i) => (i ? 180 : 0) });
  gsap.set(['.iu-sub', '.iu-meta', '.iu-enter'], { autoAlpha: 0, y: 14 });
  gsap.set(polEls, { autoAlpha: 0, scale: .4 });
  gsap.set('.iu-rings', { autoAlpha: 0, scale: .6 });
  gsap.set(['.iu-stay', '.iu-cbrand'], { autoAlpha: 0 });
  gsap.set('.iu-stay--l', { x: -30 }); gsap.set('.iu-stay--r', { x: 30 });

  const sunMoon = gsap.to(O, { rotate: '+=180', duration: 1.6, ease: 'power2.inOut', repeat: -1, repeatDelay: 1.2, paused: true });

  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
    .to('.iu-rings', { autoAlpha: 1, scale: 1, duration: 1.4, ease: 'expo.out' }, .15)
    .to('.iu-stay', { autoAlpha: 1, x: 0, duration: 1.1, stagger: .1 }, .5)
    .to('.iu-cbrand', { autoAlpha: 1, duration: .9 }, .7)
    .addLabel('open', 2.3)
    .to(['.iu-rings', '.iu-stay', '.iu-cbrand'], { autoAlpha: 0, scale: (i) => (i ? 1 : 1.25), duration: .6, ease: 'power2.in' }, 'open-=.2')
    .to('.iu-drape--l', { clipPath: 'polygon(0% 0%, 15% 0%, 5% 52%, 13% 100%, 0% 100%)', '--fold': '22px', duration: 1.7, ease: 'expo.inOut' }, 'open')
    .to('.iu-drape--r', { clipPath: 'polygon(85% 0%, 100% 0%, 100% 100%, 87% 100%, 95% 52%)', '--fold': '22px', duration: 1.7, ease: 'expo.inOut' }, 'open')
    .to('.iu-pelmet', { yPercent: -100, duration: 1, ease: 'power3.in' }, 'open+=1.2')
    .to('.iu-curtain', { autoAlpha: 0, duration: .6 }, 'open+=1.7')
    .to($$('.iu-lines .ln'), { strokeDashoffset: 0, duration: .9, stagger: .07, ease: 'power2.inOut' }, 'open+=.9')
    .to(words, { clipPath: 'inset(0 0% 0 0)', duration: .8, stagger: .25, ease: 'power2.inOut' }, 'open+=1.3')
    .to('.iu-handline .ln', { strokeDashoffset: 0, duration: .6 }, 'open+=2.1')
    .addLabel('paint', 'open+=3.5')
    .to(color, { clipPath: `circle(${reach}px at ${rx}px ${ry}px)`, duration: 1.7, ease: 'power2.inOut' }, 'paint')
    .to('.iu-sketch', { opacity: 0, duration: 1.1 }, 'paint+=.6')
    .to(s1, { scale: 1.05, duration: 2.4, ease: 'none' }, 'paint')
    .addLabel('dark', 'paint+=2.2')
    .to('.iu-blackout', { opacity: 1, duration: .35, ease: 'power2.in' }, 'dark')
    .set(s1, { opacity: 0 }, 'dark+=.4').set([s2, '.iu-spot'], { opacity: 1 }, 'dark+=.4')
    .to('.iu-blackout', { opacity: 0, duration: .08 }, 'dark+=.75').to('.iu-blackout', { opacity: .7, duration: .06 }, 'dark+=.85').to('.iu-blackout', { opacity: 0, duration: .5 }, 'dark+=.95')
    .to('.iu-beam', { opacity: 1, duration: .5 }, 'dark+=.8')
    .to(s2, { scale: 1, duration: 3, ease: 'power2.out' }, 'dark+=.4')
    .set('.iu-final', { autoAlpha: 1 }, 'dark+=1')
    .to('.iu-h1 .c', { yPercent: 0, duration: 1.1, stagger: .045, ease: 'expo.out' }, 'dark+=1.05')
    .from(O, { scale: 0, rotate: '-=200', duration: 1.4, stagger: .1, ease: 'back.out(1.6)' }, 'dark+=1.3')
    .to('.iu-sub', { autoAlpha: 1, y: 0, duration: .7 }, 'dark+=1.8')
    .to('.iu-sub path', { strokeDashoffset: 0, duration: .7, ease: 'power2.inOut' }, 'dark+=2.2')
    .to('.iu-meta', { autoAlpha: 1, y: 0, duration: .7 }, 'dark+=2.2')
    .to(polEls, { autoAlpha: 1, scale: 1, duration: .9, stagger: { each: .08, from: 'random' }, ease: 'back.out(1.7)' }, 'dark+=2')
    .to('.iu-enter', { autoAlpha: 1, y: 0, duration: .8 }, 'dark+=2.6')
    .add(() => sunMoon.play());

  // the curtain waits (at most 4 s) for the lobby photos, so it never opens on an empty stage
  const photos = Promise.all([1, 2, 3].map((n) => { const i = new Image(); i.src = IMG(n); return i.decode().catch(() => {}); }));
  const ready = Promise.race([photos, new Promise((r) => setTimeout(r, 4000))]);
  tl.addPause('open-=.2', () => ready.then(() => tl.resume()));

  return new Promise((resolve) => {
    let done = false;
    const leave = () => {
      if (done) return; done = true;
      el.classList.add('is-leaving');
      setTimeout(() => resolve({ quick: false }), 450);   // the hero starts its entrance while the iris closes
      setTimeout(() => {
        tl.kill(); sunMoon.kill(); gsap.ticker.remove(float);
        removeEventListener('pointermove', onMove); removeEventListener('resize', layout);
        el.remove();
        showBar();
      }, 1150);
    };
    $('.iu-enter').addEventListener('click', leave);
    $('.iu-skip').addEventListener('click', leave);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });
  });
}
