import { useEffect, useRef } from "react";
import { animate, type JSAnimation } from "animejs";
import { prefersReducedMotion, watchActive } from "../core/motion";

/* ------------------------------------------------------------------ */
/* Space: the dark theme's backdrop. Deep space with two depths of    */
/* stars and a faint haze, drifting very slowly (anime.js). It is the */
/* sky the camera looks up into from Dawn, and pulls back from.       */
/* ------------------------------------------------------------------ */

export type SpaceBackdropProps = {
  /** One drift of the far stars (ms). Lower is faster. */
  farDuration?: number;
  /** One drift of the near stars (ms). Lower is faster. */
  nearDuration?: number;
  /** One breath of the near stars' shimmer (ms). */
  twinkle?: number;
};

export function SpaceBackdrop({ farDuration = 160000, nearDuration = 90000, twinkle = 3800 }: SpaceBackdropProps = {}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const far = el.querySelector<HTMLElement>(".space-stars.is-far")!;
    const near = el.querySelector<HTMLElement>(".space-stars.is-near")!;
    const loops: JSAnimation[] = [
      animate(far, { translateX: ["0px", "-340px"], duration: farDuration, ease: "linear", loop: true, autoplay: false }),
      animate(near, { translateX: ["0px", "-420px"], duration: nearDuration, ease: "linear", loop: true, autoplay: false }),
      animate(near, {
        opacity: [1, 0.7],
        duration: twinkle,
        ease: "inOutSine",
        loop: true,
        alternate: true,
        autoplay: false,
      }),
    ];
    const stop = watchActive(el, (active) => {
      for (const a of loops) {
        if (active) a.play();
        else a.pause();
      }
    });
    return () => {
      stop();
      for (const a of loops) a.revert();
    };
  }, [farDuration, nearDuration, twinkle]);

  return (
    <div ref={ref} className="space" aria-hidden="true">
      <i className="space-haze" />
      <i className="space-stars is-far" />
      <i className="space-stars is-near" />
    </div>
  );
}
