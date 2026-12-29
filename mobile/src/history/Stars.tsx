import { Pressable, Text, View } from 'react-native';
import { useColors } from '../theme';

// A read-only row of stars, like ★★★★☆
export function Stars({ value }: { value: number }) {
  const colors = useColors();
  return (
    <Text style={{ color: colors.primary, fontSize: 16 }}>
      {'★'.repeat(value)}
      {'☆'.repeat(5 - value)}
    </Text>
  );
}

// Five stars to tap
export function StarPicker({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Pressable key={star} onPress={() => onChange(star)} hitSlop={6}>
          <Text style={{ fontSize: 36, color: star <= value ? colors.primary : colors.border }}>★</Text>
        </Pressable>
      ))}
    </View>
  );
}
