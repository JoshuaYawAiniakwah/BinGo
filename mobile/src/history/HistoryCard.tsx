import { useState } from 'react';
import { Text, View } from 'react-native';
import type { Role } from '../auth/AuthContext';
import { formatDate, formatPrice, LOAD_SIZE_LABELS, STATUS_LABELS } from '../format';
import { useColors } from '../theme';
import { Button, Card } from '../ui';
import type { HistoryItem } from './api';
import { Stars, StarPicker } from './Stars';

export function HistoryCard({
  item,
  role,
  busy,
  onRate,
}: {
  item: HistoryItem;
  role: Role;
  busy: boolean;
  onRate: (score: number) => void;
}) {
  const colors = useColors();
  const [rating, setRating] = useState(0);
  const [open, setOpen] = useState(false);

  const completed = item.status === 'completed';
  const other = item.counterpart?.name;
  const canRate = completed && other && item.rating.given === null;

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.muted }}>{formatDate(item.createdAt)}</Text>
        <Text style={{ color: completed ? colors.primary : colors.muted, fontWeight: '700' }}>
          {STATUS_LABELS[item.status] ?? item.status}
        </Text>
      </View>

      <Text
        style={{
          color: completed ? colors.text : colors.muted,
          fontSize: 26,
          fontWeight: '800',
        }}>
        {formatPrice(item.price)}
      </Text>
      <Text style={{ color: colors.text }}>{LOAD_SIZE_LABELS[item.loadSize]}</Text>
      {item.address ? <Text style={{ color: colors.muted }}>{item.address}</Text> : null}
      {other ? (
        <Text style={{ color: colors.text }}>
          {role === 'resident' ? 'Collector' : 'Resident'}: {other}
        </Text>
      ) : null}

      {completed && item.rating.given !== null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: colors.muted }}>You rated</Text>
          <Stars value={item.rating.given} />
        </View>
      ) : null}
      {completed && item.rating.received !== null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: colors.muted }}>{other ?? 'They'} rated you</Text>
          <Stars value={item.rating.received} />
        </View>
      ) : null}

      {canRate ? (
        open ? (
          <View style={{ gap: 10 }}>
            <StarPicker value={rating} onChange={setRating} />
            <Button
              title={rating === 0 ? 'Tap a star to rate' : 'Send rating'}
              onPress={() => rating > 0 && onRate(rating)}
              loading={busy}
            />
            <Button title="Cancel" variant="secondary" onPress={() => setOpen(false)} />
          </View>
        ) : (
          <Button title={`Rate ${other}`} variant="secondary" onPress={() => setOpen(true)} />
        )
      ) : null}
    </Card>
  );
}
