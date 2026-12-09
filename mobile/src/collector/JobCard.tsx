import { Text } from 'react-native';
import { formatPrice, LOAD_SIZE_LABELS, STATUS_LABELS } from '../format';
import { useColors } from '../theme';
import { Button, Card, Muted } from '../ui';
import type { Job } from './api';

const NEXT_STEP = {
  accepted: { status: 'on_the_way', label: "I'm on my way" },
  on_the_way: { status: 'arrived', label: "I've arrived" },
  arrived: { status: 'collected', label: 'Waste collected' },
} as const;

export function JobCard({
  job,
  busy,
  onMove,
  onPaid,
}: {
  job: Job;
  busy: boolean;
  onMove: (status: 'on_the_way' | 'arrived' | 'collected') => void;
  onPaid: () => void;
}) {
  const colors = useColors();
  const next = job.status in NEXT_STEP ? NEXT_STEP[job.status as keyof typeof NEXT_STEP] : null;

  return (
    <Card>
      <Text style={{ color: colors.muted }}>Your job</Text>
      <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>
        {STATUS_LABELS[job.status] ?? job.status}
      </Text>
      <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800' }}>
        {job.agreedPrice === null ? '' : formatPrice(job.agreedPrice)}
      </Text>
      <Text style={{ color: colors.text }}>{LOAD_SIZE_LABELS[job.loadSize]}</Text>
      {job.address ? <Text style={{ color: colors.muted }}>{job.address}</Text> : null}
      {job.resident ? (
        <Text style={{ color: colors.text }}>
          {job.resident.name} · {job.resident.phone}
        </Text>
      ) : null}

      {next ? (
        <Button title={next.label} onPress={() => onMove(next.status)} loading={busy} />
      ) : null}

      {job.status === 'collected' ? (
        <>
          {job.paymentStatus === 'unpaid' ? (
            <Button title="I received the cash" onPress={onPaid} loading={busy} />
          ) : (
            <Muted>Cash received.</Muted>
          )}
          <Muted>Waiting for the resident to confirm the pickup.</Muted>
        </>
      ) : null}
    </Card>
  );
}
