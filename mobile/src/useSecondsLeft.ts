import { useEffect, useState } from 'react';

function secondsUntil(expiresAt: string): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000));
}

// Counts down to the moment an offer lapses
export function useSecondsLeft(expiresAt: string): number {
  const [left, setLeft] = useState(() => secondsUntil(expiresAt));

  useEffect(() => {
    setLeft(secondsUntil(expiresAt));
    const timer = setInterval(() => setLeft(secondsUntil(expiresAt)), 500);
    return () => clearInterval(timer);
  }, [expiresAt]);

  return left;
}
