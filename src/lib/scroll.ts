import { brain } from "@/creature/brain";

export function scrollTo(target: Element | number, offset = 0) {
  const top = typeof target === "number" ? target : target.getBoundingClientRect().top + scrollY;
  window.scrollTo({ top: top + offset, behavior: brain.reduced ? "instant" : "smooth" });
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
