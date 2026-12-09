import { gsap, reduceMotion } from './gsap.js';
import { mountPoster, posterImages } from './intro-poster.js';

// two ways to open the site, chosen by the URL (two options for the client):
//   default         the full intro: rings, the first-look poster (?intro=collage: the collage), teaser, COMING SOON
//   ?intro=poster   only the ribbon poster, then the site
const INTRO = new URLSearchParams(location.search).get('intro');
const POSTER_ONLY = INTRO === 'poster';
const POSTER = INTRO === 'collage' ? 'collage' : 'ribbon';
const loadImg = (src) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); };

/*
 * Intro "The Unveiling" (the hotel's lobby is being redone):
 *   1. two turning rings of words on the dark, "Stay ... tuned"
 *   2. the dark lifts off the first-look poster (src/js/intro-poster.js: the ribbon, or the collage)
 *   3. the teaser: "Something new is rising", the countdown
 *   4. COMING S☉☾N (the O's are the sun and moon logo; the name is not shown until it is approved), "A refreshed experience awaits",
 *      three cards of what is coming (lobby, coffee shop, co-working), Enter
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
  <g class="iu-lines">
    <!-- track lights and a pendant -->
    <path class="ln" d="M290 86 L740 58"/>
    <path class="ln" d="M380 81 L380 92 M520 72 L520 83 M660 63 L660 74"/>
    <path class="ln pf" d="M370 92 L390 92 L395 120 L365 120 Z"/><path class="ln pf" d="M510 83 L530 83 L535 111 L505 111 Z"/><path class="ln pf" d="M650 74 L670 74 L675 102 L645 102 Z"/>
    <g class="iu-pend"><path class="ln" d="M862 0 L862 128"/><path class="ln pf" d="M842 158 Q862 120 882 158 Z"/><path class="ln" d="M856 158 Q862 168 868 158"/></g>
    <!-- the painter on an A-frame ladder, rolling the wall -->
    <path class="ln" d="M528 702 L566 434 M548 702 L584 434 M614 702 L584 434 M560 434 L590 434"/>
    <path class="ln" d="M535 655 L555 655 M541 610 L561 610 M547 565 L567 565 M553 520 L573 520 M559 476 L579 476"/>
    <path class="ln pf" d="M565 434 L567 372 L591 372 L594 434 Z"/>
    <path class="ln" d="M579 386 L579 434"/>
    <path class="ln pf" d="M561 375 L559 320 Q576 307 594 320 L595 375 Z"/>
    <circle class="ln pf" cx="577" cy="293" r="15"/>
    <path class="ln pf" d="M561 291 Q577 264 594 291 Z"/><path class="ln" d="M556 292 L599 292"/>
    <path class="ln" d="M565 325 L549 270 M549 270 L541 246 M593 325 L603 358"/>
    <path class="ln pf" d="M520 238 L556 226 L561 240 L525 252 Z"/>
    <!-- a worker carrying a plank -->
    <g class="iu-fw">
    <path class="ln pf" d="M150 602 L330 552 L334 565 L154 615 Z"/>
    <circle class="ln pf" cx="236" cy="562" r="15"/>
    <path class="ln pf" d="M220 560 Q236 533 253 560 Z"/><path class="ln" d="M215 561 L258 561"/>
    <path class="ln pf" d="M222 582 L220 642 L252 642 L250 582 Q236 574 222 582 Z"/>
    <path class="ln pf" d="M221 642 L207 714 L222 716 L236 664 L247 716 L263 714 L252 642 Z"/>
    <path class="ln" d="M206 716 L194 718 M263 716 L276 718 M226 592 L214 612 M248 590 L272 578"/>
    </g>
    <!-- a barricade and a paint tin -->
    <path class="ln pf" d="M640 652 L800 652 L800 702 L640 702 Z"/>
    <path class="ln" d="M662 652 L690 702 M702 652 L730 702 M742 652 L770 702 M782 652 L800 684"/>
    <path class="ln" d="M652 702 L632 772 M652 702 L674 772 M788 702 L768 772 M788 702 L810 772"/>
    <path class="ln pf" d="M832 732 L872 732 L868 774 L836 774 Z"/><path class="ln" d="M832 732 Q852 710 872 732 M842 732 L842 746"/>
    <!-- a guest with a suitcase, heading for reception -->
    <g class="iu-fg">
    <circle class="ln pf" cx="1010" cy="652" r="15"/>
    <path class="ln pf" d="M996 672 L992 738 L1028 738 L1024 672 Q1010 664 996 672 Z"/>
    <path class="ln pf" d="M993 738 L982 802 L997 804 L1010 756 L1024 804 L1040 802 L1027 738 Z"/>
    <path class="ln" d="M980 804 L968 806 M1040 804 L1052 806 M998 684 L986 716 M1024 684 L1050 732"/>
    <path class="ln pf" d="M1046 732 L1090 732 L1090 792 L1046 792 Z"/>
    <path class="ln" d="M1060 732 L1060 714 L1076 714 L1076 732 M1068 744 L1068 780"/>
    <circle class="ln pf" cx="1054" cy="798" r="5"/><circle class="ln pf" cx="1082" cy="798" r="5"/>
    </g>
  </g>
  <g class="iu-handline">
    <text class="hand-big" x="944" y="160">coming</text>
    <text class="hand-big" x="994" y="232">soon</text>
    <path class="ln" d="M916 258 C1010 250 1110 262 1232 252"/>
    <text class="hand-sm" x="962" y="298">something beautiful</text>
    <text class="hand-sm" x="984" y="330">is being made</text>
    <path class="ln" d="M972 352 L972 382 M1150 352 L1150 382"/>
    <path class="ln pf" d="M926 382 L1196 382 L1196 434 L926 434 Z"/>
    <text class="hand-xs" x="948" y="417">under construction</text>
  </g>`;

// what is coming, as in the client's mockup. The three pictures are crops of that mockup
// until the designer's photos arrive (replace public/img/coming-*.jpg).
const ICON = {
  sofa: '<path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 18v2M19 18v2"/>',
  cup: '<path d="M4 10h13v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3c-1 1.3 1 2.2 0 3.5M12 3c-1 1.3 1 2.2 0 3.5"/><path d="M3 22h16"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
};
const CARDS = [
  { img: '/img/coming-lobby.jpg', icon: 'sofa', t: 'Lobby enhancements', alt: 'The enhanced lobby lounge' },
  { img: '/img/coming-coffee.jpg', icon: 'cup', t: 'New coffee shop lounge', alt: 'The new coffee shop counter' },
  { img: '/img/coming-cowork.jpg', icon: 'laptop', t: 'Co-working space', alt: 'The revamped co-working space' },
];

const markup = () => `
  <div class="iu-box iu-s1">
    <svg class="iu-room" viewBox="0 0 1280 853" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="iu-back" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#ece8e1"/><stop offset=".45" stop-color="#e6e1d9"/><stop offset="1" stop-color="#d9d3ca"/></linearGradient>
        <linearGradient id="iu-left" x1="0" x2="1"><stop offset="0" stop-color="#cfc9bf"/><stop offset="1" stop-color="#dcd6cd"/></linearGradient>
        <linearGradient id="iu-ceil" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#a9a49c"/><stop offset="1" stop-color="#c3beb6"/></linearGradient>
        <linearGradient id="iu-floor" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c9c4bb"/><stop offset="1" stop-color="#b3ada4"/></linearGradient>
        <radialGradient id="iu-sun"><stop offset="0" stop-color="#fffdf8" stop-opacity=".7"/><stop offset="1" stop-color="#fffdf8" stop-opacity="0"/></radialGradient>
        
        
      </defs>
      <polygon points="0,0 1280,0 1250,140 230,140" fill="url(#iu-ceil)"/>
      <polygon points="230,140 1250,140 1250,600 230,600" fill="url(#iu-back)"/>
      <polygon points="0,0 230,140 230,600 0,853" fill="url(#iu-left)"/>
      <polygon points="1280,0 1250,140 1250,600 1280,853" fill="#cfc9c0"/>
      <polygon points="230,600 1250,600 1280,853 0,853" fill="url(#iu-floor)"/>
      <!-- exposed ducts and conduit on the raw ceiling -->
      <g stroke="#8f8a82" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75">
        <path d="M20 30 L300 128"/><path d="M120 6 L420 118"/><path d="M380 40 L1180 40" stroke-width="12" stroke="#9b968e"/>
        <path d="M940 0 L1060 132" stroke-width="5"/>
      </g>
      <!-- two tall windows on the left wall, daylight on the floor -->
      <polygon points="40,86 150,148 150,520 40,590" fill="#f8f6f1"/><polygon points="40,86 150,148 150,520 40,590" fill="none" stroke="#b7b1a8" stroke-width="5"/>
      <path d="M95 117 L95 555" stroke="#b7b1a8" stroke-width="3"/>
      <polygon points="178,164 218,186 218,476 178,500" fill="#f8f6f1" stroke="#b7b1a8" stroke-width="4"/>
      <ellipse cx="420" cy="725" rx="330" ry="80" fill="url(#iu-sun)" transform="rotate(-8 420 725)"/>
      <ellipse cx="550" cy="635" rx="240" ry="30" fill="url(#iu-sun)" opacity=".6"/>
      <!-- an opening in the back wall, like the reference -->
      <polygon points="300,300 420,300 420,600 300,600" fill="#c2bcb3"/><polygon points="300,300 420,300 420,322 300,322" fill="#b0aaa1"/>
      <!-- corner shading -->
      <path d="M230 140 L230 600 M1250 140 L1250 600" stroke="#bdb7ae" stroke-width="3"/>
      <path d="M230 600 L1250 600" stroke="#b7b1a8" stroke-width="4"/>
      <polygon points="230,140 1250,140 1250,190 230,190" fill="#000" opacity=".04"/>
    </svg>
    <img class="iu-color" src="${IMG(1)}" alt="">
    <div class="iu-shade"></div>
    <svg class="iu-sketch" viewBox="0 0 ${W} ${H}" aria-hidden="true">${SKETCH}</svg>
  </div>
  <div class="iu-box iu-s2"><img src="${IMG(2)}" alt=""></div>
  <div class="iu-spot"></div><div class="iu-beam"></div>
  <div class="iu-teaser">
    <div class="tz-glow"></div><div class="tz-dust">${Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 47) % 100}%;--d:${6 + (i * 13) % 9}s;--s:${(i * 29) % 7}s;--x:${(i % 5 - 2) * 18}px;--z:${2 + (i % 4)}px"></i>`).join("")}</div>
    <p class="tz tz-top">Dubai Marina · 2027</p>
    <svg class="tz tz-sun" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="9"/><path d="M30 4v8M30 48v8M4 30h8M48 30h8M11.6 11.6l5.6 5.6M42.8 42.8l5.6 5.6M11.6 48.4l5.6-5.6M42.8 17.2l5.6-5.6"/></svg>
    <h2 class="tz-h"><span class="tzw">Something</span> <span class="tzw">new</span> <span class="tzw">is</span> <span class="tzw"><em>rising</em></span> <span class="tzw">in</span> <span class="tzw">Dubai</span> <span class="tzw">Marina.</span></h2>
    <p class="tz tz-p">Same shore. Same warm hearts. A whole new spirit. Our new name will be revealed soon.</p>
    <div class="iu-count tz" aria-label="Countdown to the reveal, 1 March 2027">${["days","hours","minutes","seconds"].map((u) => `<div><b data-u="${u}">00</b><small>${u}</small></div>`).join("")}</div>
    <p class="tz tz-date">The reveal: 1 March 2027, 8 PM</p>
    <p class="tz tz-tag">Rooted. <i>·</i> Alive. <i>·</i> Coming soon.</p>
    <form class="tz tz-form"><input type="email" placeholder="Your email address" aria-label="Your email address" required><button type="submit">Get the first look</button></form>
    <p class="tz tz-note">Sign up for an exclusive reveal-day offer · Already have a booking? Nothing changes. Book now at marinabybloshotel.com</p>
  </div>
  <div class="iu-final">
    <div class="iu-poster" aria-hidden="false"><img class="iu-poster__bg" decoding="sync" src="/img/coming-soon.jpg" alt=""><div class="iu-poster__box"><img decoding="sync" src="/img/coming-soon.jpg" alt="Coming soon: lobby enhancements, a new coffee shop lounge and a co-working space. A refreshed experience awaits at Marina Byblos Hotel, Dubai Marina."><button class="iu-hit" type="button" aria-label="Enter the hotel site"></button></div></div>
    <div class="iu-head">
      <h1 class="iu-h1" aria-label="Coming soon"><span class="w" aria-hidden="true">${[...'Coming'].map((c) => `<span class="c">${c}</span>`).join('')}</span> <span class="br"></span><span class="w" aria-hidden="true"><span class="c">S</span><span class="c o">${mark()}</span><span class="c o">${mark()}</span><span class="c">n</span></span></h1>
      <div class="iu-sub">A refreshed experience awaits<svg viewBox="0 0 300 22" preserveAspectRatio="none"><path d="M4 14 C80 4 160 20 296 8"/></svg></div>
      <p class="iu-meta">Dubai Marina</p>
    </div>
    <div class="iu-cards">${CARDS.map((c) => `<figure class="iu-card"><div class="iu-card__img"><img src="${c.img}" alt="${c.alt}"></div><figcaption><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[c.icon]}</svg>${c.t}</figcaption></figure>`).join('')}<p class="iu-more">…and more on the way</p></div>
    <button class="iu-enter" type="button">Enter the hotel site <b>→</b></button>
  </div>
  <div class="iu-first"></div>
  <div class="iu-blackout"></div>
  <div class="iu-curtain">
    <div class="iu-rings">
      <div class="iu-ring-wrap iu-ring-wrap--a"><div class="iu-ring" data-ring="Coming soon ✦ Coming soon ✦ "></div></div>
      <div class="iu-ring-wrap iu-ring-wrap--b"><div class="iu-ring" data-ring="Something new ✦ Dubai Marina ✦ "></div></div>
    </div>
    <span class="iu-stay iu-stay--l">Stay</span><span class="iu-stay iu-stay--r">tuned</span>
    <div class="iu-cbrand">${mark()}</div>
  </div>
  <button class="iu-skip" type="button">Skip <b>→</b></button>`;

const showBar = () => {
  const bar = document.querySelector('.bar');
  if (!bar) return;
  const unit = '<span>Our lobby is being reimagined<i>✦</i></span><span>Something new is coming soon<i>✦</i></span><span>Marina Byblos Hotel · Dubai Marina<i>✦</i></span>';
  bar.innerHTML = `<div class="bar__row">${unit.repeat(8)}</div>`;
  document.documentElement.classList.add('has-bar');
  requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('is-on')));
};

export function runIntro(pageReady = Promise.resolve()) {
  const el = document.querySelector('.intro');
  const returning = document.documentElement.classList.contains('is-returning');
  if (!el || returning || reduceMotion) {
    el?.remove();
    showBar();
    return Promise.resolve({ quick: true });
  }
  if (POSTER_ONLY) return posterOnly(el, pageReady);
  el.innerHTML = markup();
  const $ = (s) => el.querySelector(s), $$ = (s) => [...el.querySelectorAll(s)];
  const room = $('.iu-room'), sketch = $('.iu-sketch');
  const s1 = $('.iu-s1'), s2 = $('.iu-s2'), color = $('.iu-color'), handline = $('.iu-handline');
  const cards = $$('.iu-card');
  let leaveNow = () => {};
  const first = mountPoster($('.iu-first'), POSTER, () => leaveNow());

  // keep each photo (and the sketch drawn on it) covering the screen, centred on what matters
  const place = (box, fx, fy) => {
    const s = Math.max(innerWidth / W, innerHeight / H), w = W * s, h = H * s;
    const x = Math.min(0, Math.max(innerWidth - w, innerWidth / 2 - fx * s)), y = Math.min(0, Math.max(innerHeight - h, innerHeight / 2 - fy * s));
    Object.assign(box.style, { width: `${w}px`, height: `${h}px`, left: `${x}px`, top: `${y}px` });
    return { s, x, y };
  };
  let g1, gk;
  const layout = () => {
    const small = innerWidth < 700;
    g1 = place(s1, small ? 700 : 640, 430);
    // the drawing fits whole on wide screens (nothing cut at the top or bottom); the empty room fills the screen behind it
    if (small) {
      // phones: the drawing is set narrower (the worker and the guest step in from the sides) and the
      // empty room is stretched so its floor meets their feet
      const s = innerWidth / 660, x = innerWidth / 2 - 700 * s, y = innerHeight * .5 - 450 * s;
      gk = { s, x, y };
      const floor = y + 600 * s, f = 600 / H, rh = Math.max(floor / f, (innerHeight - floor) / (1 - f));
      Object.assign(room.style, { left: `${x - g1.x}px`, top: `${floor - f * rh - g1.y}px`, width: `${W * s}px`, height: `${rh}px` });
      Object.assign(sketch.style, { left: `${x - g1.x}px`, top: `${y - g1.y}px`, width: `${W * s}px`, height: `${H * s}px` });
    } else {
      const s = Math.min(innerWidth / W, innerHeight / H), x = (innerWidth - W * s) / 2, y = (innerHeight - H * s) / 2;
      gk = { s, x, y };
      Object.assign(room.style, { left: `${-g1.x}px`, top: `${-g1.y}px`, width: `${innerWidth}px`, height: `${innerHeight}px` });
      Object.assign(sketch.style, { left: `${x - g1.x}px`, top: `${y - g1.y}px`, width: `${W * s}px`, height: `${H * s}px` });
    }
    const g2 = place(s2, 640, small ? 620 : 560);
    handline.setAttribute('transform', small ? 'translate(-60 20) scale(.85)' : 'translate(-20 40)');
    $('.iu-fw').setAttribute('transform', small ? 'translate(255 216) scale(.8)' : '');
    $('.iu-fg').setAttribute('transform', small ? 'translate(-70 0)' : '');
    $('.iu-pend').style.display = small ? 'none' : '';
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

  // lines draw themselves
  const lines = $$('.iu-lines .ln, .iu-handline .ln, .iu-sub path');
  const paper = $$('.iu-sketch .pf');
  lines.forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
  const words = $$('.iu-sketch text');

  const rx = gk.x + 540 * gk.s, ry = gk.y + 240 * gk.s;   // the roller's tip: the colour spreads from here
  const reach = Math.hypot(Math.max(rx, innerWidth - rx), Math.max(ry, innerHeight - ry));
  const O = $$('.iu-h1 .o');

  gsap.set(color, { clipPath: `circle(0px at ${rx}px ${ry}px)` });
  gsap.set(words, { clipPath: 'inset(0 100% 0 0)' });
  gsap.set(paper, { fillOpacity: 0 });
  gsap.set(s2, { scale: 1.06 });
  gsap.set('.iu-h1 .c', { yPercent: 115 });
  gsap.set(O, { rotate: (i) => (i ? 180 : 0) });
  gsap.set('.iu-teaser', { autoAlpha: 0 });
  gsap.set('.iu-poster', { autoAlpha: 0 });
  $('.tz-form').addEventListener('submit', (e) => { e.preventDefault(); location.href = 'mailto:reservation@marinabybloshotel.com?subject=Be%20the%20first%20to%20know&body=' + encodeURIComponent('Please keep me posted on the reveal: ' + e.target.querySelector('input').value); });
  gsap.set(['.iu-sub', '.iu-meta', '.iu-enter'], { autoAlpha: 0, y: 14 });
  gsap.set(cards, { autoAlpha: 0, y: 40 });
  gsap.set('.iu-more', { autoAlpha: 0 });
  gsap.set('.iu-rings', { autoAlpha: 0, scale: .6 });
  gsap.set(['.iu-stay', '.iu-cbrand'], { autoAlpha: 0 });
  gsap.set('.iu-stay--l', { x: -30 }); gsap.set('.iu-stay--r', { x: 30 });

  // countdown to the reveal (1 March 2027, 8 PM)
  const REVEAL = new Date(2027, 2, 1, 20, 0, 0).getTime();
  const cd = {}; $$(".iu-count b").forEach((b) => { cd[b.dataset.u] = b; });
  let cdOn = false; setTimeout(() => { cdOn = true; }, 2500);
  const tick = () => { let t = Math.max(0, Math.floor((REVEAL - Date.now()) / 1000)); const v = { days: Math.floor(t / 86400), hours: Math.floor(t % 86400 / 3600), minutes: Math.floor(t % 3600 / 60), seconds: t % 60 }; for (const k in v) { const n = String(v[k]).padStart(2, "0"); if (cd[k].textContent !== n) { cd[k].textContent = n; if (cdOn) gsap.fromTo(cd[k], { yPercent: -45, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: .45, ease: "back.out(2)" }); } } };
  tick(); const cdTimer = setInterval(tick, 1000);
  const sunMoon = gsap.to(O, { rotate: '+=180', duration: 1.6, ease: 'power2.inOut', repeat: -1, repeatDelay: 1.2, paused: true });

  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
    .to('.iu-rings', { autoAlpha: 1, scale: 1, duration: 1.4, ease: 'expo.out' }, .15)
    .to('.iu-stay', { autoAlpha: 1, x: 0, duration: 1.1, stagger: .1 }, .5)
    .to('.iu-cbrand', { autoAlpha: 1, duration: .9 }, .7)
    .addLabel('open', 2.3)
    .to(['.iu-rings', '.iu-stay', '.iu-cbrand'], { autoAlpha: 0, scale: (i) => (i ? 1 : 1.25), duration: .6, ease: 'power2.in' }, 'open-=.2')
    // where the curtain opened: the dark lifts off the first-look poster
    .set(s1, { opacity: 0 }, 'open')
    .set('.iu-first', { autoAlpha: 1 }, 'open')
    .add(() => first.play(), 'open')
    .fromTo('.iu-curtain', { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.1, ease: 'expo.inOut' }, 'open')
    .set('.iu-curtain', { autoAlpha: 0 }, 'open+=1.2')
    // then the teaser, as before
    .addLabel('tease', 'open+=5.5')   // the poster stays about 4 s
    .to('.iu-first', { autoAlpha: 0, duration: .9, ease: 'power1.inOut' }, 'tease')
    .add(() => first.stop(), 'tease+=1')
    .to('.iu-teaser', { autoAlpha: 1, duration: .8 }, 'tease')
    .from('.tz-top, .tz-sun', { autoAlpha: 0, y: 24, duration: .9, stagger: .12 }, 'tease+=.3')
    .from('.tz-h .tzw', { autoAlpha: 0, y: 34, duration: 1, stagger: .09, ease: 'expo.out' }, 'tease+=.6')
    .from('.iu-teaser .tz:not(.tz-top):not(.tz-sun)', { autoAlpha: 0, y: 22, duration: .9, stagger: .14 }, 'tease+=1.3')
    .addLabel('dark', 'tease+=4.5')   // the teaser and countdown about 3.5 s
    .set(s1, { opacity: 0 }, 'dark').set([s2, '.iu-spot', '.iu-beam'], { opacity: 1 }, 'dark')
    .to(s2, { scale: 1, duration: 3, ease: 'power2.out' }, 'dark')
    .set('.iu-final', { autoAlpha: 1 }, 'dark')
    .to('.iu-poster', { autoAlpha: 1, duration: .9, ease: 'power1.inOut' }, 'dark')
    .to('.iu-teaser', { autoAlpha: 0, duration: .9, ease: 'power1.inOut' }, 'dark')
    .to('.iu-h1 .c', { yPercent: 0, duration: 1.1, stagger: .045, ease: 'expo.out' }, 'dark+=1.05')
    .from(O, { scale: 0, rotate: '-=200', duration: 1.4, stagger: .1, ease: 'back.out(1.6)' }, 'dark+=1.3')
    .to('.iu-sub', { autoAlpha: 1, y: 0, duration: .7 }, 'dark+=1.8')
    .to('.iu-sub path', { strokeDashoffset: 0, duration: .7, ease: 'power2.inOut' }, 'dark+=2.2')
    .to('.iu-meta', { autoAlpha: 1, y: 0, duration: .7 }, 'dark+=2.2')
    .to(cards, { autoAlpha: 1, y: 0, duration: 1, stagger: .14, ease: 'expo.out' }, 'dark+=2')
    .to('.iu-more', { autoAlpha: 1, duration: .8 }, 'dark+=2.6')
    .to('.iu-enter', { autoAlpha: 1, y: 0, duration: .8 }, 'dark+=2.6')
    .add(() => sunMoon.play());
  tl.timeScale(1.3);

  // the rings wait for the page to finish setting up, and (at most 4 s) for the photos and the font, so the poster never opens half-loaded
  const photos = Promise.all([...new Set([IMG(1), IMG(2), IMG(3), '/img/coming-soon.jpg', '/img/coming-lobby.jpg', '/img/coming-coffee.jpg', '/img/coming-cowork.jpg', ...posterImages(POSTER)])].map((src) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); }).concat(document.fonts.ready));
  const ready = Promise.all([Promise.race([photos, new Promise((r) => setTimeout(r, 2500))]), pageReady]);
  // the poster measures itself while the rings still turn (they spin on the compositor), and moves a frame later
  tl.addPause('open-=.2', () => ready.then(() => { first.prepare(); requestAnimationFrame(() => requestAnimationFrame(() => tl.resume())); }));

  return new Promise((resolve) => {
    let done = false;
    const leave = () => {
      if (done) return; done = true;
      el.classList.add('is-leaving');
      setTimeout(() => resolve({ quick: false }), 450);   // the hero starts its entrance while the iris closes
      setTimeout(() => {
        tl.kill(); sunMoon.kill(); clearInterval(cdTimer); first.stop();
        removeEventListener('resize', layout);
        el.remove();
        showBar();
      }, 1150);
    };
    leaveNow = leave;
    $$('.iu-enter, .iu-hit').forEach((b) => b.addEventListener('click', leave));
    $('.iu-skip').addEventListener('click', leave);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });
  });
}

// Option 2: only the ribbon poster. While the page sets itself up the poster shows its logo on sand; it makes
// its entrance once that and its photos are ready, and leaves for the site on Enter, Skip, the logo or Escape.
function posterOnly(el, pageReady) {
  el.innerHTML = '<div class="iu-first"></div><button class="iu-skip" type="button">Skip <b>→</b></button>';
  const box = el.querySelector('.iu-first');
  let leaveNow = () => {};
  const first = mountPoster(box, 'ribbon', () => leaveNow());
  gsap.set(box, { autoAlpha: 1 });
  const photos = Promise.all(posterImages('ribbon').map(loadImg).concat(document.fonts.ready));
  Promise.all([Promise.race([photos, new Promise((r) => setTimeout(r, 3000))]), pageReady]).then(() => {
    first.prepare();
    requestAnimationFrame(() => requestAnimationFrame(() => first.play()));
  });
  return new Promise((resolve) => {
    let done = false;
    const leave = () => {
      if (done) return; done = true;
      el.classList.add('is-leaving');
      setTimeout(() => resolve({ quick: false }), 450);   // the hero starts its entrance while the iris closes
      setTimeout(() => { first.stop(); el.remove(); showBar(); }, 1150);
    };
    leaveNow = leave;
    el.querySelector('.iu-skip').addEventListener('click', leave);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });
  });
}
