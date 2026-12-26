import { useEffect, useRef } from 'react';

export function useAutoRefresh(refresh, interval = 5_000) {
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshRef.current();
      }
    }, interval);

    return () => clearInterval(timer);
  }, [interval]);
}
