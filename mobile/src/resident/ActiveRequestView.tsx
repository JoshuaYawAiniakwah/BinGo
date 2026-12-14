import { ActivityIndicator, Alert, Linking, Text, View } from 'react-native';
import { formatPrice, LOAD_SIZE_LABELS } from '../format';
import { useColors } from '../theme';
import type { LatLng } from '../types';
import { Button, Card, Muted } from '../ui';
import { CounterOfferCard } from './CounterOfferCard';
import { TrackingMap } from './TrackingMap';
import type { ActiveRequest, PendingCounter } from './api';

const HEADLINES: Record<string, string> = {
  searching: 'Looking for a collector...',
  accepted: 'Collector found',
  on_the_way: 'Your collector is on the way',
  arrived: 'Your collector has arrived',
  collected: 'Your waste was collected',
};

export function ActiveRequestView({
  request,
  counter,
  collectorSpot,
  busy,
  onCancel,
  onConfirm,
  onAcceptCounter,
  onDeclineCounter,
  onCounter,
}: {
  request: ActiveRequest;
  counter: PendingCounter | null;
  collectorSpot: LatLng | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onAcceptCounter: () => void;
  onDeclineCounter: () => void;
  onCounter: (price: number) => void;
}) {
  const colors = useColors();
  const searching = request.status === 'searching';
  const canCancel = ['searching', 'accepted', 'on_the_way'].includes(request.status);
  const showMap = ['accepted', 'on_the_way', 'arrived'].includes(request.status);

  function askToCancel() {
    Alert.alert('Cancel this request?', 'The collector will be told.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel request', style: 'destructive', onPress: onCancel },
    ]);
  }

  return (
    <>
      <Card>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800' }}>
          {HEADLINES[request.status] ?? request.status}
        </Text>
        <Text style={{ color: colors.text }}>{LOAD_SIZE_LABELS[request.loadSize]}</Text>
        {request.address ? <Text style={{ color: colors.muted }}>{request.address}</Text> : null}
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>
          {formatPrice(request.agreedPrice ?? request.offeredPrice)}
        </Text>
        {searching ? (
          <Muted>Your offer. A collector can accept it or suggest another price.</Muted>
        ) : (
          <Muted>Agreed price, paid in cash to your collector.</Muted>
        )}
      </Card>

      {searching ? (
        counter ? (
          <CounterOfferCard
            counter={counter}
            busy={busy}
            onAccept={onAcceptCounter}
            onDecline={onDeclineCounter}
            onCounter={onCounter}
          />
        ) : (
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 16 }}>
            <ActivityIndicator color={colors.primary} />
            <Muted center>Waiting for a nearby collector to answer. This usually takes a moment.</Muted>
          </View>
        )
      ) : null}

      {request.collector ? (
        <Card>
          <Text style={{ color: colors.muted }}>Your collector</Text>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>
            {request.collector.name}
          </Text>
          <Text style={{ color: colors.text }}>{request.collector.phone}</Text>
          <Button
            title="Call"
            variant="secondary"
            onPress={() => Linking.openURL(`tel:${request.collector?.phone ?? ''}`)}
          />
        </Card>
      ) : null}

      {showMap ? <TrackingMap resident={request.location} collector={collectorSpot} /> : null}

      {request.status === 'collected' ? (
        <>
          <Button title="Confirm the pickup" onPress={onConfirm} loading={busy} />
          <Muted center>
            Confirm once your waste is gone. Pay {request.collector?.name ?? 'the collector'}{' '}
            {formatPrice(request.agreedPrice ?? request.offeredPrice)} in cash.
          </Muted>
        </>
      ) : null}

      {canCancel ? (
        <Button title="Cancel request" variant="secondary" onPress={askToCancel} />
      ) : null}
    </>
  );
}
