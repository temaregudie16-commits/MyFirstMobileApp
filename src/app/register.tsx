
import React, { useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";

import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export default function RegisterScreen() {
  const { register, isLoading } = useAuth();
  const { isDark, colors, isThemeLoading } = useTheme();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loading = isLoading || isThemeLoading || isSubmitting;

  const handleRegister = async () => {
    if (loading) return;

    Keyboard.dismiss();

    const cleanName = name.trim().replace(/\s+/g, " ");
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password || !confirmPassword) {
      Alert.alert("Missing Information", "Please fill in all fields.");
      return;
    }

    if (cleanName.length < 2) {
      Alert.alert(
        "Invalid Name",
        "Your name must contain at least 2 characters."
      );
      return;
    }

    if (cleanName.length > 60) {
      Alert.alert("Invalid Name", "Your name is too long.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(cleanEmail)) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      Alert.alert(
        "Weak Password",
        "Password must contain at least 6 characters."
      );
      return;
    }

    if (password.length > 128) {
      Alert.alert("Invalid Password", "Password is too long.");
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Password Mismatch", "Your passwords do not match.");
      return;
    }

    try {
      setIsSubmitting(true);

      await register(cleanName, cleanEmail, password);

      Alert.alert(
        "Registration Successful",
        "Your account has been created successfully.",
        [
          {
            text: "Continue",
            onPress: () => router.replace("/home"),
          },
        ]
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Registration failed. Please try again.";

      Alert.alert("Registration Failed", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isThemeLoading) {
    return (
      <SafeAreaView
        style={[
          styles.safeArea,
          styles.loadingScreen,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            {/* App Branding */}
            <View style={styles.logoContainer}>
              <View
                style={[
                  styles.logo,
                  { backgroundColor: colors.primary },
                ]}
              >
                <Text style={styles.logoText}>M</Text>
              </View>

              <Text style={[styles.appName, { color: colors.heading }]}>
                My First Mobile App
              </Text>

              <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
                Create your account to get started
              </Text>
            </View>

            {/* Registration Form */}
            <View
              style={[
                styles.formCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.title, { color: colors.heading }]}>
                Create Account
              </Text>

              <Text
                style={[
                  styles.description,
                  { color: colors.secondaryText },
                ]}
              >
                Enter your information to create a new account.
              </Text>

              {/* Full Name */}
              <Text style={[styles.label, { color: colors.text }]}>
                Full Name
              </Text>

              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.input,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="Enter your full name"
                placeholderTextColor={colors.secondaryText}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
                autoCorrect={false}
                editable={!loading}
                maxLength={60}
                returnKeyType="next"
                accessibilityLabel="Full name"
              />

              {/* Email */}
              <Text style={[styles.label, { color: colors.text }]}>
                Email Address
              </Text>

              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.input,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="example@email.com"
                placeholderTextColor={colors.secondaryText}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
                maxLength={254}
                returnKeyType="next"
                accessibilityLabel="Email address"
              />

              {/* Password */}
              <Text style={[styles.label, { color: colors.text }]}>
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
                  style={[styles.passwordInput, { color: colors.text }]}
                  placeholder="Create a password"
                  placeholderTextColor={colors.secondaryText}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                  maxLength={128}
                  returnKeyType="next"
                  accessibilityLabel="Password"
                />

                <Pressable
                  onPress={() => setShowPassword((previous) => !previous)}
                  disabled={loading}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  <Text style={[styles.showText, { color: colors.primary }]}>
                    {showPassword ? "Hide" : "Show"}
                  </Text>
                </Pressable>
              </View>

              {/* Confirm Password */}
              <Text style={[styles.label, { color: colors.text }]}>
                Confirm Password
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
                  style={[styles.passwordInput, { color: colors.text }]}
                  placeholder="Confirm your password"
                  placeholderTextColor={colors.secondaryText}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                  maxLength={128}
                  returnKeyType="done"
                  onSubmitEditing={handleRegister}
                  accessibilityLabel="Confirm password"
                />

                <Pressable
                  onPress={() =>
                    setShowConfirmPassword((previous) => !previous)
                  }
                  disabled={loading}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                >
                  <Text style={[styles.showText, { color: colors.primary }]}>
                    {showConfirmPassword ? "Hide" : "Show"}
                  </Text>
                </Pressable>
              </View>

              {/* Password Hint */}
              <Text
                style={[
                  styles.passwordHint,
                  { color: colors.secondaryText },
                ]}
              >
                Password must contain at least 6 characters.
              </Text>

              {/* Register Button */}
              <Pressable
                style={[
                  styles.registerButton,
                  { backgroundColor: colors.primary },
                  loading && styles.disabledButton,
                ]}
                onPress={handleRegister}
                disabled={loading}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.registerButtonText}>
                    Create Account
                  </Text>
                )}
              </Pressable>

              {/* Login Navigation */}
              <View style={styles.loginContainer}>
                <Text
                  style={[
                    styles.loginText,
                    { color: colors.secondaryText },
                  ]}
                >
                  Already have an account?
                </Text>

                <Pressable
                  onPress={() => router.replace("/")}
                  disabled={loading}
                  accessibilityRole="button"
                >
                  <Text style={[styles.loginLink, { color: colors.primary }]}>
                    Sign In
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Footer */}
            <Text style={[styles.footer, { color: colors.secondaryText }]}>
              My First Mobile App {"\u2022"} Registration
            </Text>
          </View>
        </ScrollView>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  loadingScreen: {
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 24,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: 22,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 28,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  logoText: {
    color: "#FFFFFF",
    fontSize: 34,
    fontWeight: "800",
  },
  appName: {
    fontSize: 23,
    fontWeight: "800",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    marginTop: 7,
    textAlign: "center",
  },
  formCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 22,
  },
  title: {
    fontSize: 25,
    fontWeight: "800",
    marginBottom: 7,
  },
  description: {
    fontSize: 14,
    marginBottom: 12,
    lineHeight: 21,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    height: 52,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  passwordContainer: {
    height: 52,
    borderWidth: 1,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  passwordInput: {
    flex: 1,
    height: "100%",
    fontSize: 15,
  },
  showText: {
    fontSize: 13,
    fontWeight: "700",
    paddingLeft: 10,
  },
  passwordHint: {
    fontSize: 12,
    marginTop: 9,
  },
  registerButton: {
    height: 54,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 28,
  },
  disabledButton: {
    opacity: 0.65,
  },
  registerButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  loginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 22,
    gap: 5,
  },
  loginText: {
    fontSize: 14,
  },
  loginLink: {
    fontSize: 14,
    fontWeight: "800",
  },
  footer: {
    textAlign: "center",
    fontSize: 12,
    marginTop: 24,
  },
});
