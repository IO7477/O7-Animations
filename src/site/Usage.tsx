import { useEffect, useRef, useState, type CSSProperties } from "react";
import { animate } from "animejs";
import { prefersReducedMotion } from "../lib";

/* ------------------------------------------------------------------ */
/* Usage panel: settings sliders for one demo, and the code to port   */
/* it with exactly those settings. Moving a slider changes the demo   */
/* live and rewrites the code beside it.                              */
/* ------------------------------------------------------------------ */

export type Knob = {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  /** The value as designed; Reset goes back to it. */
  initial: number;
  /** How the value reads beside the slider. */
  show?: (v: number) => string;
};

export type KnobValues = Record<string, number>;

/** Slider state for a list of knobs. */
export function useKnobs(knobs: Knob[]) {
  const initial = () => Object.fromEntries(knobs.map((k) => [k.key, k.initial])) as KnobValues;
  const [values, setValues] = useState<KnobValues>(initial);
  const set = (key: string, v: number) => setValues((cur) => ({ ...cur, [key]: v }));
  const reset = () => setValues(initial());
  return { values, set, reset };
}

/** Round to the knob's step so the code shows tidy numbers. */
const tidy = (v: number, step: number) => {
  const places = Math.max(0, -Math.floor(Math.log10(step)));
  return Number(v.toFixed(places));
};

export function Usage({
  knobs,
  values,
  set,
  reset,
  code,
}: {
  knobs: Knob[];
  values: KnobValues;
  set: (key: string, v: number) => void;
  reset: () => void;
  code: string;
}) {
  const codeRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const first = useRef(true);

  // A soft flash on the code each time it is rewritten, so the change is easy to spot.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = codeRef.current;
    if (!el || prefersReducedMotion()) return;
    const a = animate(el, { opacity: [0.55, 1], duration: 380, ease: "outQuad" });
    return () => void a.revert();
  }, [code]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* Clipboard can be blocked; the code is still there to select. */
    }
  };

  const changed = knobs.some((k) => values[k.key] !== k.initial);

  return (
    <details className="jb-usage" open>
      <summary>Settings and code</summary>
      <div className="jb-usage-body">
        <div className="jb-knobs">
          {knobs.map((k) => {
            const v = values[k.key];
            const id = `knob-${k.key}-${k.label.replace(/\W+/g, "")}`;
            return (
              <div key={k.key} className="jb-knob">
                <label htmlFor={id}>
                  <span>{k.label}</span>
                  <output htmlFor={id}>{k.show ? k.show(v) : v}</output>
                </label>
                <input
                  id={id}
                  type="range"
                  min={k.min}
                  max={k.max}
                  step={k.step}
                  value={v}
                  onChange={(e) => set(k.key, tidy(Number(e.target.value), k.step))}
                  style={{ "--fill": `${((v - k.min) / (k.max - k.min)) * 100}%` } as CSSProperties}
                />
              </div>
            );
          })}
          <button type="button" className="jb-link-btn" onClick={reset} disabled={!changed}>
            Reset to the original
          </button>
        </div>
        <div className="jb-code">
          <button type="button" className="jb-copy" onClick={copy} aria-live="polite">
            {copied ? "Copied" : "Copy"}
          </button>
          <pre>
            <code ref={codeRef}>{code}</code>
          </pre>
        </div>
      </div>
    </details>
  );
}
