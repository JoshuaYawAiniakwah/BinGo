import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Switch, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { useSocketEvent } from '../realtime/SocketContext';
import { useColors } from '../theme';
import { Button, ErrorText, Muted, Screen, Title } from '../ui';
import {
  acceptOffer,
  counterOffer,
  declineOffer,
  ensureCollectorProfile,
  fetchCurrentJob,
  fetchIncomingOffers,
  goOfflineOnServer,
  moveJob,
  offerFromEvent,
  recordPayment,
  type IncomingOffer,
  type Job,
  type OfferEvent,
} from './api';
import { JobCard } from './JobCard';
import { OfferCard } from './OfferCard';
import { useLocationSharing } from './useLocationSharing';

// Adds an offer, or replaces it if the same offer arrives again
function upsert(list: IncomingOffer[], offer: IncomingOffer): IncomingOffer[] {
  return [offer, ...list.filter((existing) => existing.id !== offer.id)];
}

export function CollectorHome() {
  const { user, token, logout } = useAuth();
  const colors = useColors();
  const router = useRouter();
  const { online, coords, busy, error, goOnline, goOffline } = useLocationSharing(token);
  const [offers, setOffers] = useState<IncomingOffer[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [workingOn, setWorkingOn] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // The server is the source of truth: reload offers and the current job from it
  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const [incoming, current] = await Promise.all([
        fetchIncomingOffers(token),
        fetchCurrentJob(token),
      ]);
      setOffers(incoming);
      setJob(current);
    } catch {
      // The next live event or reconnect will refresh it
    }
  }, [token]);

  // First load: make sure a collector profile exists, and start offline
  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const { profile } = await ensureCollectorProfile(token);
        if (profile.isOnline) await goOfflineOnServer(token);
      } catch (err) {
        setMessage(err instanceof Error ? err.message : 'Could not load your profile.');
      }
      await refresh();
    })();
  }, [token, refresh]);

  // Live events from the server
  useSocketEvent<OfferEvent>('offer:new', (event) =>
    setOffers((list) => upsert(list, offerFromEvent(event)))
  );
  useSocketEvent<OfferEvent>('offer:updated', (event) =>
    setOffers((list) => upsert(list, offerFromEvent(event)))
  );
  useSocketEvent<{ offerId: string }>('offer:expired', ({ offerId }) =>
    setOffers((list) => list.filter((offer) => offer.id !== offerId))
  );
  useSocketEvent('request:updated', () => {
    refresh();
  });
  // Fires on the first connection and on every reconnection, so nothing is missed
  useSocketEvent('connect', () => {
    refresh();
  });

  async function run(key: string, action: () => Promise<unknown>) {
    setWorkingOn(key);
    setMessage(null);
    try {
      await action();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      await refresh();
      setWorkingOn(null);
    }
  }

  if (!user || !token) return null;

  return (
    <Screen top>
      <Title>Hello, {user.name}</Title>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>
            {online ? "You're online" : "You're offline"}
          </Text>
          {online && coords ? (
            <Muted>
              Sharing your location ({coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)})
            </Muted>
          ) : (
            <Muted>Go online to receive jobs near you.</Muted>
          )}
        </View>
        {busy ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Switch
            value={online}
            onValueChange={(value) => (value ? goOnline() : goOffline())}
            trackColor={{ true: colors.primary }}
          />
        )}
      </View>

      <ErrorText message={error ?? message} />

      {job ? (
        <JobCard
          job={job}
          busy={workingOn === job.id}
          onMove={(status) => run(job.id, () => moveJob(token, job.id, status))}
          onPaid={() => run(job.id, () => recordPayment(token, job.id))}
        />
      ) : online ? (
        offers.length > 0 ? (
          offers.map((offer) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              busy={workingOn === offer.id}
              onAccept={() => run(offer.id, () => acceptOffer(token, offer.id))}
              onDecline={() => run(offer.id, () => declineOffer(token, offer.id))}
              onCounter={(price) => run(offer.id, () => counterOffer(token, offer.id, price))}
            />
          ))
        ) : (
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
            <ActivityIndicator color={colors.primary} />
            <Muted center>Waiting for jobs near you. New ones appear here instantly.</Muted>
          </View>
        )
      ) : null}

      <Button title="Past pickups" variant="secondary" onPress={() => router.push('/history')} />
      <Button title="Log out" variant="secondary" onPress={logout} />
    </Screen>
  );
}
