'use client';

import {useEffect} from 'react';

export function useDeadline(expires, onExpire) {
  useEffect(() => {
    const deadline = Date.parse(expires);
    if (!Number.isFinite(deadline)) return;
    let timer;
    function check() {
      window.clearTimeout(timer);
      const remaining = deadline - Date.now();
      if (remaining <= 0) onExpire();
      // Browser timers accept a signed 32-bit delay, even for invitations months away.
      else timer = window.setTimeout(check, Math.min(remaining, 2147483647));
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
