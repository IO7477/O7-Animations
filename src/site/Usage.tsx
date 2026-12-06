import { useEffect, useRef, useState, type CSSProperties } from "react";
import { animate } from "animejs";
import { prefersReducedMotion } from "../lib";

/* ------------------------------------------------------------------ */
/* Usage panel: settings sliders for one demo, and the code to port   */
/* it with exactly those settings. Moving a slider changes the demo   */
/* live and rewrites the code beside it.                              */
/* ------------------------------------------------------------------ */

type Base = { key: string; label: string };

/** A slider. */
export type RangeKnob = Base & {
  kind?: "range";
  min: number;
  max: number;
  step: number;
  /** The value as designed; Reset goes back to it. */
  initial: number;
  /** How the value reads beside the slider. */
  show?: (v: number) => string;
};
/** An on/off switch. */
export type ToggleKnob = Base & { kind: "toggle"; initial: boolean };
/** A dropdown, for variants and easings. */
export type SelectKnob = Base & { kind: "select"; initial: string; options: { value: string; label: string }[] };
/** A colour picker. */
export type ColorKnob = Base & { kind: "color"; initial: string };

export type Knob = RangeKnob | ToggleKnob | SelectKnob | ColorKnob;

/* Each demo reads its own keys with the right type. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type KnobValues = Record<string, any>;

/** Settings state for a list of knobs. */
export function useKnobs(knobs: Knob[]) {
  const initial = () => Object.fromEntries(knobs.map((k) => [k.key, k.initial])) as KnobValues;
  const [values, setValues] = useState<KnobValues>(initial);
  const set = (key: string, v: unknown) => setValues((cur) => ({ ...cur, [key]: v }));
  const reset = () => setValues(initial());
  return { values, set, reset };
}

/** Group the knobs by kind in the panel: sliders first, then dropdowns, colours and switches. */
const ORDER = { range: 0, select: 1, color: 2, toggle: 3 } as const;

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
  set: (key: string, v: unknown) => void;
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
          {[...knobs]
            .sort((a, b) => ORDER[a.kind ?? "range"] - ORDER[b.kind ?? "range"])
            .map((k) => (
              <KnobInput key={k.key} knob={k} value={values[k.key]} set={(v) => set(k.key, v)} />
            ))}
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

function KnobInput({ knob: k, value, set }: { knob: Knob; value: unknown; set: (v: unknown) => void }) {
  const id = `knob-${k.key}-${k.label.replace(/\W+/g, "")}`;
  if (k.kind === "toggle") {
    const on = Boolean(value);
    return (
      <div className="jb-knob is-toggle">
        <span id={id}>{k.label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby={id}
          className={`jb-switch${on ? " is-on" : ""}`}
          onClick={() => set(!on)}
        >
          <i />
        </button>
      </div>
    );
  }
  if (k.kind === "select") {
    return (
      <div className="jb-knob">
        <label htmlFor={id}>
          <span>{k.label}</span>
        </label>
        <select id={id} className="jb-select" value={String(value)} onChange={(e) => set(e.target.value)}>
          {k.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    );
  }
  if (k.kind === "color") {
    const c = String(value);
    return (
      <div className="jb-knob is-color">
        <label htmlFor={id}>
          <span>{k.label}</span>
          <output htmlFor={id}>{c}</output>
        </label>
        <input id={id} type="color" className="jb-color" value={c} onChange={(e) => set(e.target.value)} />
      </div>
    );
  }
  const v = Number(value);
  return (
    <div className="jb-knob">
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
        onChange={(e) => set(tidy(Number(e.target.value), k.step))}
        style={{ "--fill": `${((v - k.min) / (k.max - k.min)) * 100}%` } as CSSProperties}
      />
    </div>
  );
}
