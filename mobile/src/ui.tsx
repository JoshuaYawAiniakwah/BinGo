import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from './theme';

// A screen that avoids the keyboard and the notch
export function Screen({ children, top }: { children: ReactNode; top?: boolean }) {
  const colors = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            padding: 24,
            justifyContent: top ? 'flex-start' : 'center',
            gap: 16,
          }}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <Text style={{ color: colors.text, fontSize: 30, fontWeight: '800' }}>{children}</Text>;
}

export function Muted({ children, center }: { children: ReactNode; center?: boolean }) {
  const colors = useColors();
  return (
    <Text style={{ color: colors.muted, fontSize: 15, textAlign: center ? 'center' : 'left' }}>
      {children}
    </Text>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  const colors = useColors();
  if (!message) return null;
  return <Text style={{ color: colors.danger, fontSize: 15 }}>{message}</Text>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.text, fontWeight: '600' }}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.card,
          color: colors.text,
          borderRadius: 10,
          paddingHorizontal: 14,
          paddingVertical: 12,
          fontSize: 16,
        }}
        {...props}
      />
    </View>
  );
}

export function Button({
  title,
  onPress,
  loading,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'primary' | 'secondary';
}) {
  const colors = useColors();
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      style={({ pressed }) => ({
        backgroundColor: primary ? colors.primary : 'transparent',
        borderWidth: primary ? 0 : 1,
        borderColor: colors.border,
        opacity: loading ? 0.6 : pressed ? 0.85 : 1,
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
      })}>
      {loading ? (
        <ActivityIndicator color={primary ? colors.onPrimary : colors.primary} />
      ) : (
        <Text
          style={{
            color: primary ? colors.onPrimary : colors.text,
            fontWeight: '700',
            fontSize: 16,
          }}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

// Two side-by-side choices, used to pick resident or collector
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              paddingVertical: 12,
              alignItems: 'center',
              borderRadius: 10,
              borderWidth: 1,
              borderColor: selected ? colors.primary : colors.border,
              backgroundColor: selected ? colors.primary : colors.card,
            }}>
            <Text
              style={{
                color: selected ? colors.onPrimary : colors.text,
                fontWeight: '700',
              }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Shown if a request is slow: the free server may be waking up
export function SlowNotice({ loading }: { loading: boolean }) {
  const colors = useColors();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(timer);
  }, [loading]);

  if (!slow) return null;
  return (
    <Text style={{ color: colors.muted, textAlign: 'center' }}>
      Waking up the server. On the free plan this can take up to a minute.
    </Text>
  );
}

// A bordered box that groups related information
export function Card({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: 12,
        padding: 16,
        gap: 8,
      }}>
      {children}
    </View>
  );
}

// A vertical list where exactly one option is selected
export function OptionList<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; hint?: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={{
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: selected ? colors.primary : colors.border,
              backgroundColor: selected ? colors.primary : colors.card,
            }}>
            <Text
              style={{
                color: selected ? colors.onPrimary : colors.text,
                fontWeight: '700',
              }}>
              {option.label}
            </Text>
            {option.hint ? (
              <Text style={{ color: selected ? colors.onPrimary : colors.muted }}>
                {option.hint}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
