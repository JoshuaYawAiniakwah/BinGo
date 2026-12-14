import { useState } from 'react';
import { Text, View } from 'react-native';
import { formatPrice, parseCedis } from '../format';
import { useColors } from '../theme';
import { Button, Card, ErrorText, Field } from '../ui';
import { useSecondsLeft } from '../useSecondsLeft';
import type { PendingCounter } from './api';

export function CounterOfferCard({
  counter,
  busy,
  onAccept,
  onDecline,
  onCounter,
}: {
  counter: PendingCounter;
  busy: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onCounter: (price: number) => void;
}) {
  const colors = useColors();
  const left = useSecondsLeft(counter.expiresAt);
  const [countering, setCountering] = useState(false);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const expired = left === 0;

  function submit() {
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
        <Text style={{ color: colors.muted }}>{counter.collectorName} suggests</Text>
        <Text style={{ color: expired ? colors.danger : colors.muted }}>
          {expired ? 'Expired' : `${left}s left`}
        </Text>
      </View>
      <Text style={{ color: colors.text, fontSize: 32, fontWeight: '800' }}>
        {formatPrice(counter.price)}
      </Text>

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
          <Button title="Send my price" onPress={submit} loading={busy} />
          <Button title="Cancel" variant="secondary" onPress={() => setCountering(false)} />
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <Button title="Accept this price" onPress={onAccept} loading={busy} />
          {expired || busy ? null : (
            <>
              {counter.round < 3 ? (
                <Button
                  title="Suggest another price"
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
