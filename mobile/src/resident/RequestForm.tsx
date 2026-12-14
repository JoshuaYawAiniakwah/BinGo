import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import { LOAD_SIZE_LABELS, parseCedis } from '../format';
import { useColors } from '../theme';
import type { LatLng, LoadSize } from '../types';
import { Button, ErrorText, Field, Muted, OptionList } from '../ui';
import type { NewRequest } from './api';

const SIZE_HINTS: Record<LoadSize, string> = {
  small: 'A few bags',
  half: 'About half a tricycle load',
  full: 'One full tricycle load',
  extra_large: 'More than one load, the collector may need two trips',
};

const SIZES: LoadSize[] = ['small', 'half', 'full', 'extra_large'];

export function RequestForm({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: (input: NewRequest) => void;
}) {
  const colors = useColors();
  const [loadSize, setLoadSize] = useState<LoadSize>('full');
  const [price, setPrice] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [spot, setSpot] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Uses the phone's location as the pickup spot
  const locate = useCallback(async () => {
    setLocating(true);
    setError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new Error(
          'BinGo needs your location so a collector can find you. Allow it in Settings.'
        );
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setSpot({ latitude: position.coords.latitude, longitude: position.coords.longitude });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get your location.');
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  function submit() {
    const offeredPrice = parseCedis(price);
    if (!spot) {
      setError('We need your location first.');
      return;
    }
    if (offeredPrice === null) {
      setError('Enter the price you would pay, between GH₵0.01 and GH₵1,000.');
      return;
    }
    if (address.trim().length < 3) {
      setError('Describe where to find you, for example a landmark or house name.');
      return;
    }
    setError(null);
    onSubmit({
      loadSize,
      latitude: spot.latitude,
      longitude: spot.longitude,
      address: address.trim(),
      notes: notes.trim() || undefined,
      offeredPrice,
    });
  }

  return (
    <>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>
        Request a pickup
      </Text>

      <OptionList<LoadSize>
        options={SIZES.map((size) => ({
          value: size,
          label: LOAD_SIZE_LABELS[size],
          hint: SIZE_HINTS[size],
        }))}
        value={loadSize}
        onChange={setLoadSize}
      />

      <Field
        label="Your price (GH₵)"
        placeholder="20"
        keyboardType="decimal-pad"
        value={price}
        onChangeText={setPrice}
      />
      <Muted>Offer what you would normally pay. Collectors can accept or suggest another price.</Muted>

      <Field
        label="Where should the collector come?"
        placeholder="Behind the blue kiosk, house 12"
        autoCapitalize="sentences"
        value={address}
        onChangeText={setAddress}
      />
      <Field
        label="Notes (optional)"
        placeholder="Call when you arrive"
        autoCapitalize="sentences"
        value={notes}
        onChangeText={setNotes}
      />

      {spot ? (
        <Muted>
          Using your current location ({spot.latitude.toFixed(5)}, {spot.longitude.toFixed(5)})
        </Muted>
      ) : (
        <Button
          title={locating ? 'Finding you...' : 'Use my current location'}
          variant="secondary"
          onPress={locate}
          loading={locating}
        />
      )}

      <ErrorText message={error} />
      <Button title="Find a collector" onPress={submit} loading={busy} />
    </>
  );
}
