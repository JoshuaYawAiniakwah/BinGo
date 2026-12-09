import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { formatPrice, LOAD_SIZE_LABELS, parseCedis } from '../format';
import { useColors } from '../theme';
import { Button, Card, ErrorText, Field } from '../ui';
import type { IncomingOffer } from './api';

function secondsLeft(expiresAt: string): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000));
}

export function OfferCard({
  offer,
  busy,
  onAccept,
  onDecline,
  onCounter,
}: {
  offer: IncomingOffer;
  busy: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onCounter: (price: number) => void;
}) {
  const colors = useColors();
  const [left, setLeft] = useState(() => secondsLeft(offer.expiresAt));
  const [countering, setCountering] = useState(false);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Counts down to when the offer lapses
  useEffect(() => {
    const timer = setInterval(() => setLeft(secondsLeft(offer.expiresAt)), 500);
    return () => clearInterval(timer);
  }, [offer.expiresAt]);

  const expired = left === 0;
  const disabled = busy || expired;

  function submitCounter() {
    const price = parseCedis(amount);
    if (price === null) {
      setError('Enter a price between GH₵0.01 and GH₵1,000.');
      return;
    }
    setError(null);
    onCounter(price);
  }

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.muted }}>
          {offer.round === 1 ? 'New job' : `Counter-offer (round ${offer.round})`}
        </Text>
        <Text style={{ color: expired ? colors.danger : colors.muted }}>
          {expired ? 'Expired' : `${left}s left`}
        </Text>
      </View>

      <Text style={{ color: colors.text, fontSize: 32, fontWeight: '800' }}>
        {formatPrice(offer.price)}
      </Text>
      <Text style={{ color: colors.text, fontSize: 16 }}>
        {LOAD_SIZE_LABELS[offer.request.loadSize]}
      </Text>
      {offer.request.address ? (
        <Text style={{ color: colors.muted }}>{offer.request.address}</Text>
      ) : null}
      {offer.request.notes ? (
        <Text style={{ color: colors.muted }}>{offer.request.notes}</Text>
      ) : null}

      {countering ? (
        <View style={{ gap: 10 }}>
          <Field
            label="Your price (GH₵)"
            placeholder="25"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
          <ErrorText message={error} />
          <Button title="Send counter-offer" onPress={submitCounter} loading={busy} />
          <Button title="Cancel" variant="secondary" onPress={() => setCountering(false)} />
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <Button title="Accept" onPress={onAccept} loading={busy} />
          {disabled ? null : (
            <>
              {offer.round < 3 ? (
                <Button
                  title="Counter with another price"
                  variant="secondary"
                  onPress={() => setCountering(true)}
                />
              ) : null}
              <Button title="Decline" variant="secondary" onPress={onDecline} />
            </>
          )}
        </View>
      )}
    </Card>
  );
}
