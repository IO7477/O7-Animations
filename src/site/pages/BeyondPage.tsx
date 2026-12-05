import { useLayoutEffect, useRef } from "react";
import { animate, splitText, stagger } from "animejs";
import { prefersReducedMotion } from "../../lib";

/** The page on the far side of the event horizon demo. */
export function BeyondPage({ onBack }: { onBack: () => void }) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const title = el.querySelector<HTMLElement>(".jb-beyond-title")!;
    const split = splitText(title, { chars: true });
    const a = animate(split.chars, {
      opacity: [0, 1],
      rotate: () => [Math.random() * 60 - 30, 0],
      translateY: [24, 0],
      delay: stagger(28, { start: 600, from: "center" }),
      duration: 900,
      ease: "outExpo",
    });
    return () => {
      a.revert();
      split.revert();
    };
  }, []);

  return (
    <section ref={ref} className="jb-beyond">
      <p className="jb-kicker">Past the event horizon</p>
      <h1 className="jb-beyond-title">Nothing escapes. Except this button.</h1>
      <p className="jb-lede">
        The whole page you were on fell into the hole as one piece, and this one spun out of it. Go back the same way:
        the spin runs the other direction.
      </p>
      <button type="button" className="jb-btn is-primary" onClick={onBack}>
        Climb back out
      </button>
    </section>
  );
}
