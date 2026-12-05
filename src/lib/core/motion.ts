/** Shared motion gate for anime.js work. JS animation ignores the CSS reduced-motion rule, so every hook checks here first. */

export const prefersReducedMotion = (): boolean => {
  try {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

/**
 * Tell a looping animation when it should run: only while `el` is on screen and the tab is visible.
 * The callback fires once straight away with the current state, then on every change.
 * Returns a cleanup function.
 */
export const watchActive = (el: Element, onChange: (active: boolean) => void): (() => void) => {
  let onScreen = true;
  let last: boolean | null = null;
  const emit = () => {
    const active = onScreen && !document.hidden;
    if (active !== last) {
      last = active;
      onChange(active);
    }
  };
  const io =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => {
          onScreen = entry.isIntersecting;
          emit();
        })
      : null;
  io?.observe(el);
  document.addEventListener("visibilitychange", emit);
  emit();
  return () => {
    io?.disconnect();
    document.removeEventListener("visibilitychange", emit);
  };
};
