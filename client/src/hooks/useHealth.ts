import { useEffect, useState } from 'react';
import { getHealth } from '../services/api';

export type ServiceStatus = 'checking' | 'online' | 'offline';

export function useHealth(): ServiceStatus {
  const [status, setStatus] = useState<ServiceStatus>('checking');

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function check() {
      try {
        await getHealth(controller.signal);
        if (active) setStatus('online');
      } catch {
        if (active) setStatus('offline');
      }
    }

    void check();
    const timer = window.setInterval(() => void check(), 30_000);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  return status;
}
