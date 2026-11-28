"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  target: number;
  prefix?: string;
  suffix?: string;
  comma?: boolean;
  duration?: number;
};

function format(value: number, comma: boolean): string {
  const whole = Math.floor(value);
  return comma ? whole.toLocaleString("en-US") : String(whole);
}

/**
 * Counts up to `target` the first time it scrolls into view.
 * The server renders the final number, so the page is correct without JavaScript
 * and for visitors who prefer reduced motion.
 */
export function CountUp({ target, prefix = "", suffix = "", comma = false, duration = 1600 }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(target);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    let frame = 0;
    let started = false;

    const observer = new IntersectionObserver(
      (entries) => {
        if (started || !entries.some((entry) => entry.isIntersecting)) return;
        started = true;
        observer.disconnect();

        const startedAt = performance.now();
        const tick = (now: number) => {
          const progress = Math.min((now - startedAt) / duration, 1);
          setValue(target * (1 - Math.pow(1 - progress, 3))); // ease-out cubic
          if (progress < 1) frame = requestAnimationFrame(tick);
          else setValue(target);
        };
        setValue(0);
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [target, duration]);

  return (
    <span ref={ref}>
      {prefix}
      {format(value, comma)}
      {suffix}
    </span>
  );
}
