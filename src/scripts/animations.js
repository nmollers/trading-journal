// All animations in one place: Lenis (smooth scroll) + GSAP (ScrollTrigger, SplitText).
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lenis = null;

// Scroll to an element (smooth when Lenis is running)
export function scrollToEl(target) {
  if (lenis) lenis.scrollTo(target, { offset: -24 });
  else document.querySelector(target)?.scrollIntoView();
}

// 1. Smooth scroll, hooked into the GSAP ticker so ScrollTrigger stays in sync
export function initSmoothScroll() {
  if (reduceMotion()) return;
  lenis = new Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Make links to #anchors scroll smoothly too
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      lenis.scrollTo(a.getAttribute('href'), { offset: -24 });
    });
  });
}

// 2. Intro: title slides up word by word, then the rest of the hero
export function introAnimation() {
  if (reduceMotion()) return;
  const title = document.querySelector('[data-split]');
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });

  if (title) {
    const split = SplitText.create(title, { type: 'words', mask: 'words' });
    tl.from(split.words, { yPercent: 110, duration: 1.1, stagger: 0.07 });
  }
  tl.to('[data-intro]', { opacity: 1, y: 0, duration: 0.8, stagger: 0.1 }, '-=0.6');
  gsap.set('[data-intro]', { y: 20 });
}

// 3. Sections fade in as they scroll into view
export function scrollReveals() {
  gsap.utils.toArray('.reveal:not([data-intro])').forEach((el) => {
    if (reduceMotion()) return gsap.set(el, { opacity: 1 });
    gsap.fromTo(
      el,
      { opacity: 0, y: 40 },
      {
        opacity: 1, y: 0, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 85%' },
      },
    );
  });
}

// 4. Number counts up from 0 to its final value
export function countUp(el, value, format) {
  // Stop a count-up that is still running, otherwise it overwrites the new value
  el._countTween?.kill();
  if (reduceMotion() || !Number.isFinite(value)) {
    el.textContent = format(value);
    return;
  }
  const obj = { v: 0 };
  el._countTween = gsap.to(obj, {
    v: value, duration: 1.4, ease: 'power2.out',
    onUpdate: () => (el.textContent = format(obj.v)),
  });
}

// 5. The equity curve line gets "drawn"
export function drawLine(path) {
  if (reduceMotion() || !path) return;
  const length = path.getTotalLength();
  gsap.fromTo(
    path,
    { strokeDasharray: length, strokeDashoffset: length },
    { strokeDashoffset: 0, duration: 1.8, ease: 'power2.inOut' },
  );
}

// 6. Table rows come in one by one
export function staggerRows(rows) {
  if (reduceMotion() || !rows.length) return;
  gsap.from(rows, { opacity: 0, x: -16, duration: 0.5, stagger: 0.04, ease: 'power2.out' });
}

// 7. Short "pulse" as feedback, e.g. after saving a trade
export function pulse(el) {
  if (reduceMotion() || !el) return;
  gsap.fromTo(el, { scale: 0.96 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
}

// 8. Row fades out before it gets removed
export function removeRow(row, done) {
  if (reduceMotion()) return done();
  gsap.to(row, { opacity: 0, x: 30, duration: 0.3, onComplete: done });
}
