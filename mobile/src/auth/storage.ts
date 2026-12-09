import * as SecureStore from 'expo-secure-store';

// The login token lives in the phone's secure storage (the Keychain on iPhone), not in plain storage.
const KEY = 'bingo_token';

export async function loadToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(KEY, token);
}

export async function clearToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    // Nothing to clear
  }
}
