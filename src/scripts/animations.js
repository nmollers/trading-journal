// Alle animaties op één plek: Lenis (smooth scroll) + GSAP (ScrollTrigger, SplitText).
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. Smooth scroll, gekoppeld aan de GSAP-ticker zodat ScrollTrigger synchroon loopt
export function initSmoothScroll() {
  if (reduceMotion()) return;
  const lenis = new Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Links naar #ankers ook smooth laten scrollen
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      lenis.scrollTo(a.getAttribute('href'), { offset: -24 });
    });
  });
}

// 2. Intro: titel komt per woord omhoog, daarna de rest van de hero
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

// 3. Secties faden in zodra ze in beeld scrollen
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

// 4. Getal telt op van 0 naar de eindwaarde
export function countUp(el, value, format) {
  if (reduceMotion() || !Number.isFinite(value)) {
    el.textContent = format(value);
    return;
  }
  const obj = { v: 0 };
  gsap.to(obj, {
    v: value, duration: 1.4, ease: 'power2.out',
    onUpdate: () => (el.textContent = format(obj.v)),
  });
}

// 5. Lijn van de equity curve wordt "getekend"
export function drawLine(path) {
  if (reduceMotion() || !path) return;
  const length = path.getTotalLength();
  gsap.fromTo(
    path,
    { strokeDasharray: length, strokeDashoffset: length },
    { strokeDashoffset: 0, duration: 1.8, ease: 'power2.inOut' },
  );
}

// 6. Tabelrijen komen één voor één binnen
export function staggerRows(rows) {
  if (reduceMotion() || !rows.length) return;
  gsap.from(rows, { opacity: 0, x: -16, duration: 0.5, stagger: 0.04, ease: 'power2.out' });
}

// 7. Kort "pulsje" als feedback, bv. na het opslaan van een trade
export function pulse(el) {
  if (reduceMotion() || !el) return;
  gsap.fromTo(el, { scale: 0.96 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
}

// 8. Rij verdwijnt netjes voordat hij verwijderd wordt
export function removeRow(row, done) {
  if (reduceMotion()) return done();
  gsap.to(row, { opacity: 0, x: 30, duration: 0.3, onComplete: done });
}
