// Styles + fonts are linked from index.html <head> so they block render (no unstyled flash).
import { ScrollTrigger, finePointer, reduceMotion } from './js/gsap.js';
import { initSmooth, stopScroll, startScroll } from './js/smooth.js';
import { runIntro } from './js/intro.js';
import { prepareHero, heroIntro } from './js/hero.js';
import { initNav } from './js/nav.js';
import { initCursor } from './js/cursor.js';
import { initBooking } from './js/booking.js';
import { initReveals, revealSteps } from './js/reveals.js';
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
// while the intro plays, ScrollTrigger must not re-measure the whole page by itself (the window's load
// event lands mid-intro); the page is measured once while the rings still cover it, and again after the intro
const AUTO_REFRESH = 'visibilitychange,DOMContentLoaded,load,resize';
if (!quick) ScrollTrigger.config({ autoRefreshEvents: 'visibilitychange,DOMContentLoaded,resize' });
const pageReady = new Promise((done) => {
  if (quick) { setup.forEach((f) => f()); done(); return; }
  setup.splice(setup.indexOf(initReveals), 1, ...revealSteps());
  let i = 0;
  // give the browser a breath between steps; a message (unlike setTimeout) is not held back to once a
  // second when the tab is in the background, so the intro never waits long on the setup
  const pause = (fn) => { const c = new MessageChannel(); c.port1.onmessage = fn; c.port2.postMessage(0); };
  const step = () => { setup[i++](); if (i < setup.length) pause(step); else document.fonts.ready.then(() => { ScrollTrigger.refresh(); done(); }); };   // measured with the real fonts
  // at once: the rings grow in and spin on the compositor, so the setup underneath does not stutter them
  pause(step);
});
const intro = runIntro(pageReady);

// idle work: run when the browser has a moment
const idle = (fn, timeout) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, timeout / 2));

// WebGL is desktop-only and loaded on demand so it never blocks first paint. With the intro it waits until
// the intro is gone, so its setup (shaders, picture uploads) never lands in the middle of the intro's motion.
const loadGL = () => {
  if (!finePointer || reduceMotion || window.innerWidth <= 900) return;
  idle(() => import('./js/gl/images.js').then((m) => m.initGLImages(document.querySelector('.gl'))), 2500);
};
if (quick) loadGL();

Promise.all([intro, pageReady]).then(([info]) => {
  heroIntro(info);
  startScroll();
  if (info.quick) ScrollTrigger.refresh();
  else {
    // after the iris has closed, so the re-measure does not stutter it; the page was measured once already
    setTimeout(() => { ScrollTrigger.config({ autoRefreshEvents: AUTO_REFRESH }); ScrollTrigger.refresh(); loadGL(); }, 900);
  }
  // the concierge chat loads on its own, after the page is up
  const loadChat = () => import('./js/chat.js').then((c) => c.initChat());
  if ('requestIdleCallback' in window) requestIdleCallback(loadChat, { timeout: 3000 });
  else setTimeout(loadChat, 1500);
});
