'use client';

import {useEffect} from 'react';

export function usePortabilityDeadline(expires, onExpire) {
  useEffect(() => {
    const deadline = Date.parse(expires);
    if (!Number.isFinite(deadline)) return;
    let timer;
    function check() {
      window.clearTimeout(timer);
      const remaining = deadline - Date.now();
      if (remaining <= 0) onExpire();
      else timer = window.setTimeout(check, remaining);
    }
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, [expires, onExpire]);
}
