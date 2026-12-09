import { useColorScheme } from 'react-native';

const palettes = {
  light: {
    background: '#F6F8F7',
    card: '#FFFFFF',
    text: '#14201A',
    muted: '#5E6B64',
    border: '#D5DDD8',
    primary: '#1B7F4B',
    onPrimary: '#FFFFFF',
    danger: '#C0392B',
  },
  dark: {
    background: '#0E1512',
    card: '#16201B',
    text: '#EAF1ED',
    muted: '#9AA8A0',
    border: '#2A3830',
    primary: '#35B574',
    onPrimary: '#06150D',
    danger: '#FF6B5B',
  },
};

// Colors that follow the phone's light or dark setting
export function useColors() {
  return palettes[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
