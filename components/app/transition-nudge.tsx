"use client";

import { useEffect, useState } from "react";

/**
 * Works around a React bug in Next 15.5: a page update that arrives in
 * several chunks can suspend and miss its wake-up, so a refresh, action or
 * navigation finishes on the server but never shows. Any state change makes
 * React retry, so make one after each fetch completes.
 * Remove once we're on a Next version without the bug; check by saving a
 * sponsor brief on /event and seeing it appear.
 */
export function TransitionNudge() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const timers = new Set<number>();
    const nudgeAfter = (ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        setTick((n) => n + 1);
      }, ms);
      timers.add(id);
    };
    const observer = new PerformanceObserver((list) => {
      const fetched = list
        .getEntries()
        .some(
          (e) => (e as PerformanceResourceTiming).initiatorType === "fetch",
        );
      if (!fetched) return;
      // The second covers a slow device still rendering at the first.
      nudgeAfter(50);
      nudgeAfter(500);
    });
    observer.observe({ type: "resource" });
    return () => {
      observer.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return null;
}
