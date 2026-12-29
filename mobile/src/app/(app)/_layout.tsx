import { Stack } from 'expo-router';
import { useColors } from '../../theme';

export default function AppLayout() {
  const colors = useColors();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="history"
        options={{
          headerShown: true,
          title: 'Past pickups',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      />
    </Stack>
  );
}
