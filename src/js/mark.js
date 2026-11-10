import { gsap, reduceMotion } from './gsap.js';

/*
 * The Leyen mark is a sun over a moon. It keeps its own day and night, independent
 * of scrolling (the nav hides while scrolling down, so a scroll-linked turn would
 * rarely be seen): sun up for a second, a steady turn to moon up, a second, and on
 * round to sun again, always turning the same way.
 * The two halves have the same radius (393 units) around centres 74 units apart,
 * so turning about the middle of the viewBox swaps them exactly.
 */
const HOLD = 1; // seconds each side stays up
const TURN = 1.6; // seconds per half turn

export function initMark() {
  const marks = document.querySelectorAll('.mark');
  if (!marks.length || reduceMotion) return;
  gsap.set(marks, { transformOrigin: '50% 50%' });
  gsap.timeline({ repeat: -1, defaults: { duration: TURN, ease: 'power2.inOut' } })
    .to(marks, { rotation: 180 }, HOLD)
    .to(marks, { rotation: 360 }, HOLD + TURN + HOLD);
}
