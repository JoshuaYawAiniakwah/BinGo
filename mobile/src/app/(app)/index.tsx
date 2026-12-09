import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { CollectorHome } from '../../collector/CollectorHome';
import { useColors } from '../../theme';
import { Button, Muted, Screen, Title } from '../../ui';

function ResidentHome() {
  const { user, token, logout } = useAuth();
  const colors = useColors();
  const [count, setCount] = useState<number | null>(null);

  // Proof that the saved login works: ask the live server for this user's pickups
  useEffect(() => {
    if (!token) return;
    apiFetch<{ requests: unknown[] }>('/requests/mine', { token })
      .then((data) => setCount(data.requests.length))
      .catch(() => setCount(null));
  }, [token]);

  if (!user) return null;

  return (
    <Screen>
      <Title>Hello, {user.name}</Title>
      <Muted>
        Signed in as a {user.role} with {user.phone}.
      </Muted>

      <View
        style={{
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 12,
          padding: 16,
          gap: 4,
        }}>
        <Text style={{ color: colors.muted }}>Your pickup requests</Text>
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800' }}>
          {count === null ? '...' : count}
        </Text>
      </View>

      <Muted>Requesting a pickup comes next.</Muted>
      <Button title="Log out" variant="secondary" onPress={logout} />
    </Screen>
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
  if (!user) return null;
  return user.role === 'collector' ? <CollectorHome /> : <ResidentHome />;
}
