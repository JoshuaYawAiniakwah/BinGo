// The server the app talks to. This is the live API on Render.
// To test against a server on your own computer, create mobile/.env containing:
//   EXPO_PUBLIC_API_URL=http://YOUR-LAPTOP-IP:4000
// and restart Expo. (Values starting with EXPO_PUBLIC_ are bundled into the app, so never put secrets in them.)
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://bingo-api-eoru.onrender.com';
