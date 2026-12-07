
import React, { useEffect, useState } from "react";

import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Keyboard,
  TouchableWithoutFeedback,
  StatusBar,
  ScrollView,
} from "react-native";

import { router } from "expo-router";

import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { login, isLoggedIn, isLoading } = useAuth();
  const { isDark, colors, isThemeLoading } = useTheme();

  useEffect(() => {
    if (!isLoading && isLoggedIn) {
      router.replace("/home");
    }
  }, [isLoading, isLoggedIn]);

  const handleLogin = async () => {
    if (submitting) return;

    const cleanEmail = email.trim().toLowerCase();

    // Validate empty fields
    if (!cleanEmail || !password) {
      Alert.alert(
        "Missing Information",
        "Please enter your email address and password."
      );
      return;
    }

    // Validate email format
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(cleanEmail)) {
      Alert.alert(
        "Invalid Email",
        "Please enter a valid email address."
      );
      return;
    }

    // Validate password length
    if (password.length < 6) {
      Alert.alert(
        "Invalid Password",
        "Your password must contain at least 6 characters."
      );
      return;
    }

    try {
      setSubmitting(true);
      Keyboard.dismiss();

      await login(cleanEmail, password);

      router.replace("/home");
    } catch (error) {
      console.error("Login failed:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Incorrect email or password. Please try again.";

      Alert.alert("Login Failed", message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = () => {
    if (submitting) return;

    Keyboard.dismiss();
    router.push("/register");
  };

  const togglePasswordVisibility = () => {
    setShowPassword((current) => !current);
  };

  if (isLoading || isThemeLoading || isLoggedIn) {
    return (
      <View
        style={[
          styles.center,
          { backgroundColor: colors.background },
        ]}
      >
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
        />

        <ActivityIndicator
          size="large"
          color={colors.primary}
        />

        <Text
          style={[
            styles.loadingText,
            { color: colors.secondaryText },
          ]}
        >
          {isLoggedIn
            ? "Opening dashboard..."
            : "Checking your session..."}
        </Text>
      </View>
    );
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <View
        style={[
          styles.container,
          { backgroundColor: colors.background },
        ]}
      >
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
        />

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Login Card */}
          <View
            style={[
              styles.loginCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            {/* App Logo */}
            <View
              style={[
                styles.logoContainer,
                {
                  backgroundColor: isDark
                    ? "#1E3A5F"
                    : "#DBEAFE",
                },
              ]}
            >
              <Text style={styles.logo}>🎓</Text>
            </View>

            {/* Heading */}
            <Text
              style={[
                styles.title,
                { color: colors.heading },
              ]}
            >
              My First Mobile App
            </Text>

            <Text
              style={[
                styles.subtitle,
                { color: colors.secondaryText },
              ]}
            >
              Welcome back! Login to continue.
            </Text>

            {/* Email */}
            <Text
              style={[
                styles.label,
                { color: colors.text },
              ]}
            >
              Email Address
            </Text>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                  color: colors.heading,
                },
              ]}
              placeholder="Enter your email"
              placeholderTextColor={colors.secondaryText}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!submitting}
              returnKeyType="next"
              textContentType="emailAddress"
              autoComplete="email"
              maxLength={254}
            />

            {/* Password */}
            <Text
              style={[
                styles.label,
                { color: colors.text },
              ]}
            >
              Password
            </Text>

            <View
              style={[
                styles.passwordContainer,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.border,
                },
              ]}
            >
              <TextInput
                style={[
                  styles.passwordInput,
                  { color: colors.heading },
                ]}
                placeholder="Enter your password"
                placeholderTextColor={colors.secondaryText}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!submitting}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                textContentType="password"
                autoComplete="current-password"
                maxLength={128}
              />

              <Pressable
                onPress={togglePasswordVisibility}
                disabled={submitting}
                style={styles.visibilityButton}
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
              >
                <Text
                  style={[
                    styles.visibilityText,
                    { color: colors.primary },
                  ]}
                >
                  {showPassword ? "Hide" : "Show"}
                </Text>
              </Pressable>
            </View>

            {/* Login Button */}
            <Pressable
              style={({ pressed }) => [
                styles.button,
                submitting && styles.disabledButton,
                pressed && !submitting && styles.pressedButton,
              ]}
              onPress={handleLogin}
              disabled={submitting}
              accessibilityRole="button"
            >
              {submitting ? (
                <View style={styles.buttonLoading}>
                  <ActivityIndicator color="#FFFFFF" />

                  <Text style={styles.buttonText}>
                    Signing in...
                  </Text>
                </View>
              ) : (
                <Text style={styles.buttonText}>
                  Login →
                </Text>
              )}
            </Pressable>

            {/* Register */}
            <View style={styles.registerContainer}>
              <Text
                style={[
                  styles.registerText,
                  { color: colors.secondaryText },
                ]}
              >
                Don't have an account?
              </Text>

              <Pressable
                disabled={submitting}
                onPress={handleRegister}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.registerLink,
                    { color: colors.primary },
                  ]}
                >
                  Create Account
                </Text>
              </Pressable>
            </View>

            {/* Information */}
            <View
              style={[
                styles.noteContainer,
                {
                  backgroundColor: isDark
                    ? "#1E293B"
                    : "#EFF6FF",
                },
              ]}
            >
              <Text style={styles.noteIcon}>ℹ️</Text>

              <Text
                style={[
                  styles.note,
                  { color: colors.secondaryText },
                ]}
              >
                Use your registered account to access your
                student dashboard and application features.
              </Text>
            </View>
          </View>

          {/* Footer */}
          <Text
            style={[
              styles.footer,
              { color: colors.secondaryText },
            ]}
          >
            My First Mobile App · 2026
          </Text>
        </ScrollView>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 30,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },

  loadingText: {
    fontSize: 14,
    fontWeight: "600",
    marginTop: 10,
  },

  loginCard: {
    padding: 24,
    borderRadius: 22,
    borderWidth: 1,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },

  logoContainer: {
    width: 76,
    height: 76,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: 20,
  },

  logo: {
    fontSize: 38,
  },

  title: {
    fontSize: 25,
    fontWeight: "900",
    textAlign: "center",
  },

  subtitle: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 28,
    marginTop: 9,
  },

  label: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },

  input: {
    borderWidth: 1,
    paddingHorizontal: 15,
    paddingVertical: 15,
    borderRadius: 12,
    marginBottom: 18,
    fontSize: 15,
  },

  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 23,
    minHeight: 53,
  },

  passwordInput: {
    flex: 1,
    paddingHorizontal: 15,
    paddingVertical: 14,
    fontSize: 15,
  },

  visibilityButton: {
    paddingHorizontal: 15,
    paddingVertical: 12,
  },

  visibilityText: {
    fontWeight: "800",
    fontSize: 12,
  },

  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 54,
  },

  disabledButton: {
    opacity: 0.6,
  },

  pressedButton: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },

  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },

  buttonLoading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  registerContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 22,
  },

  registerText: {
    fontSize: 13,
  },

  registerLink: {
    fontSize: 13,
    fontWeight: "800",
  },

  noteContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    marginTop: 22,
    gap: 9,
  },

  noteIcon: {
    fontSize: 17,
  },

  note: {
    flex: 1,
    fontSize: 11,
    lineHeight: 17,
  },

  footer: {
    textAlign: "center",
    marginTop: 25,
    fontSize: 11,
  },
});
