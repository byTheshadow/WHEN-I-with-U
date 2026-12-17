import { useEffect, useState } from 'react';

export const isCharacterTreeSeason = (date = new Date()) => date.getMonth() === 11;

export function useCharacterTreeSeason() {
  const [available, setAvailable] = useState(isCharacterTreeSeason);
  useEffect(() => {
    let timer;
    const refresh = () => {
      const now = new Date();
      setAvailable(isCharacterTreeSeason(now));
      const nextBoundary = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      clearTimeout(timer);
      timer = setTimeout(refresh, Math.min(nextBoundary - now + 50, 2147483647));
    };
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return available;
}
