import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useColors } from '../theme';
import { Button, Card, Muted, Title } from '../ui';

export function RatingCard({
  busy,
  onSubmit,
  onSkip,
}: {
  busy: boolean;
  onSubmit: (score: number) => void;
  onSkip: () => void;
}) {
  const colors = useColors();
  const [score, setScore] = useState(0);

  return (
    <>
      <Title>All done!</Title>
      <Muted>Your waste was collected. How was your collector?</Muted>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          {[1, 2, 3, 4, 5].map((value) => (
            <Pressable key={value} onPress={() => setScore(value)} hitSlop={8}>
              <Text style={{ fontSize: 44, color: value <= score ? colors.primary : colors.border }}>
                ★
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>
      <Button
        title={score === 0 ? 'Tap a star to rate' : 'Send rating'}
        onPress={() => score > 0 && onSubmit(score)}
        loading={busy}
      />
      <Button title="Skip" variant="secondary" onPress={onSkip} />
    </>
  );
}
