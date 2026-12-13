import { useEffect, useRef, useState } from "react";

/**
 * Native-style pull-to-refresh for a scrollable element.
 * Returns a ref to attach to the scroll container (or falls back to the page
 * scroll when no ref is attached), plus the current pull distance and a
 * `refreshing` flag while `onRefresh` is in flight. Touch-only — desktop
 * mouse behavior is untouched.
 */
export function usePullToRefresh(onRefresh) {
  const ref = useRef(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const pullRef = useRef(0);
  const cbRef = useRef(onRefresh);

  useEffect(() => {
    cbRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    const el = ref.current || document.scrollingElement;
    if (!el) return;
    let startY = 0;
    let active = false;

    const onStart = (e) => {
      if (e.touches.length !== 1 || el.scrollTop > 0) {
        active = false;
        return;
      }
      active = true;
      startY = e.touches[0].clientY;
    };
    const onMove = (e) => {
      if (!active || e.touches.length < 1) return;
      const delta = e.touches[0].clientY - startY;
      const next = delta > 0 ? Math.min(delta * 0.4, 72) : 0;
      pullRef.current = next;
      setPull(next);
    };
    const onEnd = () => {
      if (!active) return;
      active = false;
      const triggered = pullRef.current > 48;
      pullRef.current = 0;
      setPull(0);
      if (triggered) {
        setRefreshing(true);
        Promise.resolve(cbRef.current?.()).finally(() => setRefreshing(false));
      }
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
    };
  }, []);

  return { ref, pull, refreshing };
}