import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { Button, ErrorText, Field, Muted, Screen, SlowNotice, Title } from '../ui';

export default function LoginScreen() {
  const { login } = useAuth();
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    if (!phone.trim() || !password) {
      setError('Enter your phone number and password.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await login(phone.trim(), password);
      // Success: the app switches to the home screen by itself
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title>BinGo</Title>
      <Muted>Log in to request or collect a pickup.</Muted>

      <Field
        label="Phone number"
        placeholder="0241234567"
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />
      <Field
        label="Password"
        placeholder="Your password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <ErrorText message={error} />
      <Button title="Log in" onPress={onSubmit} loading={busy} />
      <SlowNotice loading={busy} />
      <Button title="Create an account" variant="secondary" onPress={() => router.push('/signup')} />
    </Screen>
  );
}
