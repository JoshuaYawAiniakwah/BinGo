import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { acceptOffer, counterOffer, declineOffer } from '../collector/api';
import { useSocketEvent } from '../realtime/SocketContext';
import { useColors } from '../theme';
import type { JobStatus, LatLng } from '../types';
import { Button, Card, ErrorText, Muted, Screen, Title } from '../ui';
import { ActiveRequestView } from './ActiveRequestView';
import {
  cancelRequest,
  confirmPickup,
  createRequest,
  fetchActiveRequest,
  fetchCollectorSpot,
  fetchPendingCounter,
  isTrackable,
  rateCollector,
  type ActiveRequest,
  type NewRequest,
  type PendingCounter,
} from './api';
import { RatingCard } from './RatingCard';
import { RequestForm } from './RequestForm';

const NO_COLLECTORS = 'No collector is available near you right now. Please try again in a moment.';

export function ResidentHome() {
  const { user, token, logout } = useAuth();
  const colors = useColors();
  const router = useRouter();
  // undefined means "still loading"
  const [active, setActive] = useState<ActiveRequest | null | undefined>(undefined);
  const [counter, setCounter] = useState<PendingCounter | null>(null);
  const [collectorSpot, setCollectorSpot] = useState<LatLng | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ratingFor, setRatingFor] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // The server is the source of truth: reload everything about the current request
  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const request = await fetchActiveRequest(token);
      setActive(request);
      if (!request) {
        setCounter(null);
        setCollectorSpot(null);
        return;
      }
      setCounter(
        request.status === 'searching' ? await fetchPendingCounter(token, request.id) : null
      );
      setCollectorSpot(isTrackable(request.status) ? await fetchCollectorSpot(token, request.id) : null);
    } catch {
      // If the very first load fails, show the form instead of a spinner forever
      setActive((current) => (current === undefined ? null : current));
    }
  }, [token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Live events from the server
  useSocketEvent<{ request: { status: JobStatus } }>('request:updated', (event) => {
    if (event.request.status === 'no_collectors_found') setNotice(NO_COLLECTORS);
    refresh();
  });
  useSocketEvent('offer:updated', () => {
    refresh();
  });
  useSocketEvent('offer:expired', () => {
    refresh();
  });
  useSocketEvent<{ requestId: string; location: LatLng }>('collector:location', (event) => {
    if (active && event.requestId === active.id) setCollectorSpot(event.location);
  });
  // Fires on the first connection and on every reconnection, so nothing is missed
  useSocketEvent('connect', () => {
    refresh();
  });

  async function act(action: () => Promise<unknown>) {
    setWorking(true);
    setMessage(null);
    try {
      await action();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      await refresh();
      setWorking(false);
    }
  }

  async function submitRequest(input: NewRequest) {
    if (!token) return;
    setWorking(true);
    setMessage(null);
    setNotice(null);
    try {
      const created = await createRequest(token, input);
      if (created.status === 'no_collectors_found') setNotice(NO_COLLECTORS);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      await refresh();
      setWorking(false);
    }
  }

  if (!user || !token) return null;

  // After a finished pickup, ask for a rating
  if (ratingFor) {
    return (
      <Screen>
        <RatingCard
          busy={working}
          onSkip={() => setRatingFor(null)}
          onSubmit={(score) =>
            act(async () => {
              await rateCollector(token, ratingFor, score);
              setRatingFor(null);
            })
          }
        />
        <ErrorText message={message} />
      </Screen>
    );
  }

  if (active === undefined) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: 12 }}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Muted center>Loading...</Muted>
        </View>
      </Screen>
    );
  }

  return (
    <Screen top>
      <Title>Hello, {user.name}</Title>
      <ErrorText message={message} />

      {notice && !active ? (
        <Card>
          <Muted>{notice}</Muted>
        </Card>
      ) : null}

      {active ? (
        <ActiveRequestView
          request={active}
          counter={counter}
          collectorSpot={collectorSpot}
          busy={working}
          onCancel={() => act(() => cancelRequest(token, active.id))}
          onConfirm={() =>
            act(async () => {
              await confirmPickup(token, active.id);
              setRatingFor(active.id);
            })
          }
          onAcceptCounter={() => counter && act(() => acceptOffer(token, counter.id))}
          onDeclineCounter={() => counter && act(() => declineOffer(token, counter.id))}
          onCounter={(price) => counter && act(() => counterOffer(token, counter.id, price))}
        />
      ) : (
        <RequestForm busy={working} onSubmit={submitRequest} />
      )}

      <Button title="Past pickups" variant="secondary" onPress={() => router.push('/history')} />
      <Button title="Log out" variant="secondary" onPress={logout} />
    </Screen>
  );
}
