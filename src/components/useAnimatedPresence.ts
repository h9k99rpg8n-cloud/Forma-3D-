import {useEffect, useRef, useState} from 'react';

export function useAnimatedPresence<T = true>(
  open: boolean,
  data?: T | null,
  exitMs = 155
): {
  mounted: boolean;
  closing: boolean;
  latestData: T | null;
} {
  const [mounted, setMounted] = useState(open);
  const latestRef = useRef<T | null>(data ?? null);
  if (open && data !== undefined && data !== null) {
    latestRef.current = data;
  }

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (!mounted) return;
    const timer = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [open, mounted, exitMs]);

  return {
    mounted: open || mounted,
    closing: !open && mounted,
    latestData: open ? (data ?? latestRef.current) : latestRef.current,
  };
}
