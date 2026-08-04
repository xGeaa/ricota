import { Stack, router } from 'expo-router';
import { AuthProvider, useAuth } from '../store/AuthContext';
import { useEffect } from 'react';

function RootNavigator() {
  const { token, loading } = useAuth();

    console.log('token:', token, 'loading:', loading);


  useEffect(() => {
    if (loading) return;
    if (!token) {
      router.replace('/(auth)/login');
    } else {
      router.replace('/(tabs)');
    }
  }, [token, loading]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}