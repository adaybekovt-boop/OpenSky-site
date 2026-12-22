import type Lenis from "lenis";

export const scroller: { lenis: Lenis | null } = { lenis: null };

export function scrollTo(target: Element | number, offset = 0) {
  const l = scroller.lenis;
  if (l) l.scrollTo(target as HTMLElement | number, { offset, duration: 0.9 });
  else if (typeof target === "number") window.scrollTo({ top: target });
  else target.scrollIntoView();
}

/** Brings an element into view if it is not already, and waits for the page to settle. */
export async function reveal(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (r.top < innerHeight * 0.45 && r.bottom > innerHeight * 0.75) return;
  scrollTo(el, r.height < innerHeight ? -(innerHeight - r.height) / 2 : 0);
  const until = performance.now() + 1300;
  await new Promise<void>((done) => {
    let last = NaN;
    const wait = () => {
      const y = el.getBoundingClientRect().top;
      if ((y === last && Math.abs(y) < innerHeight) || performance.now() > until) return done();
      last = y;
      setTimeout(wait, 60);
    };
    setTimeout(wait, 120);
  });
}
