import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useAuth, type Role } from '../auth/AuthContext';
import {
  Button,
  ErrorText,
  Field,
  Muted,
  Screen,
  Segmented,
  SlowNotice,
  Title,
} from '../ui';

export default function SignupScreen() {
  const { signup } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('resident');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    if (name.trim().length < 2) {
      setError('Enter your name.');
      return;
    }
    if (!phone.trim()) {
      setError('Enter your phone number.');
      return;
    }
    if (password.length < 8) {
      setError('Your password needs at least 8 characters.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await signup({ name: name.trim(), phone: phone.trim(), password, role });
      // Success: the app switches to the home screen by itself
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title>Create your account</Title>
      <Muted>Are you getting waste collected, or collecting it?</Muted>

      <Segmented<Role>
        options={[
          { label: 'Resident', value: 'resident' },
          { label: 'Collector', value: 'collector' },
        ]}
        value={role}
        onChange={setRole}
      />

      <Field
        label="Full name"
        placeholder="Ama Mensah"
        autoCapitalize="words"
        value={name}
        onChangeText={setName}
      />
      <Field
        label="Phone number"
        placeholder="0241234567"
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
      />
      <Field
        label="Password"
        placeholder="At least 8 characters"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <ErrorText message={error} />
      <Button title="Sign up" onPress={onSubmit} loading={busy} />
      <SlowNotice loading={busy} />
      <Button
        title="I already have an account"
        variant="secondary"
        onPress={() => router.replace('/login')}
      />
    </Screen>
  );
}
