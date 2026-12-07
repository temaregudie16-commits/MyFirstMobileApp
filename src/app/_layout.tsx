
import React, { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";

import { AuthProvider, useAuth } from "../context/AuthContext";
import { ThemeProvider } from "../context/ThemeContext";

function RootNavigator() {
  const { isLoggedIn, isLoading } = useAuth();

  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const currentScreen = segments[0];

    // The index route is represented by an undefined first segment.
    const isAuthScreen =
      currentScreen === undefined || currentScreen === "register";

    if (!isLoggedIn && !isAuthScreen) {
      router.replace("/");
    } else if (isLoggedIn && isAuthScreen) {
      router.replace("/home");
    }
  }, [isLoggedIn, isLoading, segments, router]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="register" />
      <Stack.Screen name="home" />
      <Stack.Screen name="students" />
      <Stack.Screen name="api-users" />
      <Stack.Screen name="api-user-details" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="student-details" />
      <Stack.Screen name="edit-student" />
      <Stack.Screen name="explore" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    </AuthProvider>
  );
}
