import { gsap, SplitText, reduceMotion } from './gsap.js';
import { buildOdo, setOdo } from './odometer.js';

const KEY = 'mbh-intro';

function imageReady(src) {
  return new Promise((resolve) => {
    if (!src) return resolve();
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = src;
  });
}

/*
 * Sunrise loader drawn from the Leyen mark (+ Lusion rolling counter):
 * the mark's horizon bars draw, its moon bowl rises beneath, and its sun
 * (rays + dome) climbs from behind the horizon with real load progress while
 * the counter rolls. Then the sun swells and opens into a circular window
 * that reveals the hero. Resolves when the page underneath should start its intro.
 */
const RISE = 430;            // SVG units the rays start below the horizon
const DOME_RISE = 150;       // the dome (sun disc) starts just hidden, so it peeks up from the first moment
const SUN_C = [800, 521];    // centre of the sun dome in the mark's viewBox
const ORIGIN = SUN_C.join(' ');
export function runLoader() {
  const el = document.querySelector('.loader');
  const returning = document.documentElement.classList.contains('is-returning');
  if (!el || returning || reduceMotion) {
    el?.remove();
    return Promise.resolve({ quick: true });
  }

  const sun = el.querySelector('.loader__sun');
  const markSvg = el.querySelector('.loader__mark');
  const rays = el.querySelector('.loader__rays');
  const dome = el.querySelector('.loader__dome');
  gsap.set(rays, { y: RISE });
  gsap.set(dome, { y: DOME_RISE });
  gsap.set('.loader__horizon', { scaleX: 0, svgOrigin: '800 520' });
  gsap.set('.loader__water', { opacity: 0, scaleX: 0.2, svgOrigin: '800 640' });
  // the sun's centre on screen (for the reveal window)
  const sunCentre = () => {
    const pt = markSvg.createSVGPoint();
    pt.x = SUN_C[0]; pt.y = SUN_C[1];
    const s = pt.matrixTransform(markSvg.getScreenCTM());
    return [s.x, s.y];
  };
  const odoEl = el.querySelector('[data-odo-loader]');
  buildOdo(odoEl, '000');
  const word = el.querySelector('.loader__word span');
  const poster = document.querySelector('.hero__video')?.getAttribute('poster');

  const state = { p: 0 };
  let target = 0.1;
  let swapped = false;

  gsap.timeline()
    .to('.loader__horizon', { scaleX: 1, duration: 1.1, ease: 'expo.inOut' })
    .to('.loader__water', { opacity: 1, scaleX: 1, duration: 1.2, ease: 'expo.out' }, '-=0.5')
    .from(['.loader__brand', '.loader__coords'], { autoAlpha: 0, y: 10, duration: 0.8, stagger: 0.1 }, 0.2)
    .from(word, { yPercent: 110, duration: 1, ease: 'expo.out' }, 0.5);

  const render = () => {
    gsap.set(rays, { y: RISE * (1 - state.p) });
    gsap.set(dome, { y: DOME_RISE * (1 - state.p) });
    setOdo(odoEl, Math.round(state.p * 100), { duration: 0.35 });
    if (!swapped && state.p > 0.62) {
      swapped = true;
      gsap.timeline()
        .to(word, { yPercent: -110, duration: 0.45, ease: 'power3.in' })
        .add(() => { word.textContent = 'check out as a friend'; })
        .fromTo(word, { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: 'expo.out' });
    }
  };
  const tick = () => { state.p += (target - state.p) * 0.06; render(); };
  gsap.ticker.add(tick);

  const tasks = [document.fonts?.ready, imageReady(poster), new Promise((r) => setTimeout(r, 1800))];
  let done = 0;
  tasks.forEach((t) => Promise.resolve(t).then(() => { done += 1; target = Math.max(target, (done / tasks.length) * 0.94); }));
  const ready = Promise.race([Promise.all(tasks), new Promise((r) => setTimeout(r, 4500))]);

  return ready.then(() => new Promise((resolve) => {
    gsap.ticker.remove(tick);
    const [cx, cy] = sunCentre();
    const reach = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    const mask = { r: 0 };

    gsap.timeline({
      onComplete: () => {
        el.remove();
        try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* storage blocked */ }
      },
    })
      .to(state, { p: 1, duration: 0.7, ease: 'power2.inOut', onUpdate: render })
      .to(sun, { scale: 1.25, svgOrigin: ORIGIN, duration: 0.5, ease: 'power2.out' })
      .to(markSvg, { filter: 'drop-shadow(0px 0px 70px rgba(228, 85, 64, 0.65))', duration: 0.5, ease: 'power2.out' }, '<')
      .to(['.loader__brand', '.loader__coords', '.loader__word', '.loader__count', '.loader__water', '.loader__horizon'], { autoAlpha: 0, duration: 0.4 }, '<')
      .add(() => {
        const [x, y] = sunCentre();
        el.style.setProperty('--x', `${x}px`);
        el.style.setProperty('--y', `${y}px`);
        el.classList.add('is-revealing');
      })
      // the sun becomes a window onto the hero
      .to(mask, {
        r: reach, duration: 1.5, ease: 'expo.inOut',
        onUpdate: () => el.style.setProperty('--r', `${mask.r}px`),
      })
      .to(sun, { scale: 14, svgOrigin: ORIGIN, opacity: 0, duration: 1.5, ease: 'expo.inOut' }, '<')
      .add(() => resolve({ quick: false, cx, cy }), '-=1.1');
  }));
}
