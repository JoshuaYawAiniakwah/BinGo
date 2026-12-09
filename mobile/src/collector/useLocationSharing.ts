import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { goOfflineOnServer, goOnlineOnServer, sendLocation } from './api';

type Coords = { latitude: number; longitude: number };

// The server treats a collector as offline if it has not heard their location for 2 minutes,
// so a "heartbeat" repeats the last known spot even while the phone is standing still.
const HEARTBEAT_MS = 30000;

export function useLocationSharing(token: string | null) {
  const [online, setOnline] = useState(false);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscription = useRef<Location.LocationSubscription | null>(null);
  const heartbeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastCoords = useRef<Coords | null>(null);

  const stopSharing = useCallback(() => {
    subscription.current?.remove();
    subscription.current = null;
    if (heartbeat.current) clearInterval(heartbeat.current);
    heartbeat.current = null;
  }, []);

  // Stop sharing when the screen goes away
  useEffect(() => stopSharing, [stopSharing]);

  const goOnline = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new Error(
          'BinGo needs your location to match you with nearby pickups. Allow it in Settings.'
        );
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const start = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      await goOnlineOnServer(token, start.latitude, start.longitude);

      lastCoords.current = start;
      setCoords(start);
      setOnline(true);

      subscription.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 20 },
        (update) => {
          const next = {
            latitude: update.coords.latitude,
            longitude: update.coords.longitude,
          };
          lastCoords.current = next;
          setCoords(next);
          sendLocation(token, next.latitude, next.longitude).catch(() => {});
        }
      );

      heartbeat.current = setInterval(() => {
        const spot = lastCoords.current;
        if (spot) sendLocation(token, spot.latitude, spot.longitude).catch(() => {});
      }, HEARTBEAT_MS);
    } catch (err) {
      stopSharing();
      setOnline(false);
      setError(err instanceof Error ? err.message : 'Could not go online.');
    } finally {
      setBusy(false);
    }
  }, [token, stopSharing]);

  const goOffline = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setError(null);
    stopSharing();
    try {
      await goOfflineOnServer(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not go offline.');
    } finally {
      setOnline(false);
      setCoords(null);
      setBusy(false);
    }
  }, [token, stopSharing]);

  return { online, coords, busy, error, goOnline, goOffline };
}
