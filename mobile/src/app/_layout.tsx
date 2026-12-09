import { Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from '../auth/AuthContext';
import { SocketProvider } from '../realtime/SocketContext';
import { useColors } from '../theme';
import { SlowNotice } from '../ui';

function RootStack() {
  const { user, loading } = useAuth();
  const colors = useColors();

  // While the saved login is being checked
  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
          backgroundColor: colors.background,
        }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <SlowNotice loading />
      </View>
    );
  }

  // Logged out: only login and signup exist. Logged in: only the app exists.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
      </Stack.Protected>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <SocketProvider>
        <RootStack />
      </SocketProvider>
    </AuthProvider>
  );
}
