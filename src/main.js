// Styles + fonts are linked from index.html <head> so they block render (no unstyled flash).
import { ScrollTrigger, finePointer, reduceMotion } from './js/gsap.js';
import { initSmooth, stopScroll, startScroll } from './js/smooth.js';
import { runIntro } from './js/intro.js';
import { prepareHero, heroIntro } from './js/hero.js';
import { initNav } from './js/nav.js';
import { initCursor } from './js/cursor.js';
import { initBooking } from './js/booking.js';
import { initReveals } from './js/reveals.js';
import { initCollage, initReel, initRooms, initDining } from './js/scenes.js';
import { initMarquees } from './js/marquee.js';
import { initStory } from './js/story.js';
import { initAmenities } from './js/amenities.js';
import { initSections } from './js/sections.js';
import { initMark } from './js/mark.js';

window.__mbh = true; // tells the inline safety timer that JS booted
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

// The intro starts first, so its frames are never held up. The rest of the page sets itself up while the
// curtain is still closed (its rings spin on the compositor, so they keep moving), and the curtain opens
// only once that is done. A returning visitor sees no intro, so it all runs at once.
initSmooth();
stopScroll();
prepareHero();

const setup = [
  initCursor,
  initBooking,
  // pinned scenes first, in page order, so later triggers measure the added pin spacing
  initCollage, initReel, initRooms, initDining, initStory,
  initReveals, initMarquees, initAmenities, initSections,
  initMark, // logo keeps its own sun/moon cycle
  initNav, // its colour-switch triggers span every section, so they go after all pins
];
const introEl = document.querySelector('.intro');
const quick = reduceMotion || !introEl || getComputedStyle(introEl).display === 'none';
const pageReady = new Promise((done) => {
  if (quick) { setup.forEach((f) => f()); done(); return; }
  let i = 0;
  const step = () => { setup[i++](); if (i < setup.length) setTimeout(step, 0); else done(); };
  setTimeout(step, 1500);   // after the rings have grown in
});
const intro = runIntro(pageReady);

// WebGL is desktop-only and loaded on demand so it never blocks first paint.
if (finePointer && !reduceMotion && window.innerWidth > 900) {
  const load = () => import('./js/gl/images.js').then((m) => m.initGLImages(document.querySelector('.gl')));
  if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 2500 });
  else setTimeout(load, 1200);
}

Promise.all([intro, pageReady]).then(([info]) => {
  heroIntro(info);
  startScroll();
  ScrollTrigger.refresh();
  // the concierge chat loads on its own, after the page is up
  const loadChat = () => import('./js/chat.js').then((c) => c.initChat());
  if ('requestIdleCallback' in window) requestIdleCallback(loadChat, { timeout: 3000 });
  else setTimeout(loadChat, 1500);
});
