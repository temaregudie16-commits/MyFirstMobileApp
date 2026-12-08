
import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Switch,
  Alert,
  Pressable,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";

import AppBottomTabs from "../components/app-bottom-tabs";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import {
  sendInstantNotification,
  scheduleDailyAttendanceReminder,
  cancelDailyAttendanceReminder,
  isDailyReminderScheduled,
} from "../services/notification-service";

const STUDENTS_KEY = "@my_first_mobile_app_students";
const NOTIFICATIONS_KEY = "@my_first_mobile_app_notifications";

type Student = {
  id: string;
  name: string;
  department: string;
};

export default function SettingsScreen() {
  const { isDark, setDarkMode, colors, isThemeLoading } = useTheme();
  const { changePassword, userEmail } = useAuth();

  const [notifications, setNotifications] = useState(true);
  const [reminderHour, setReminderHour] = useState("08");
  const [reminderMinute, setReminderMinute] = useState("00");
  const [reminderScheduled, setReminderScheduled] = useState(false);
  const [schedulingReminder, setSchedulingReminder] = useState(false);
  const [studentCount, setStudentCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [updatingNotifications, setUpdatingNotifications] = useState(false);
  const [updatingTheme, setUpdatingTheme] = useState(false);
  const [deletingStudents, setDeletingStudents] = useState(false);

  // Change password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const styles = createStyles(colors, isDark);

  // Load settings and student records
  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);

      const [savedNotifications, savedStudents] = await Promise.all([
        AsyncStorage.getItem(NOTIFICATIONS_KEY),
        AsyncStorage.getItem(STUDENTS_KEY),
      ]);

      setNotifications(
        savedNotifications === null
          ? true
          : savedNotifications === "true"
      );

      if (savedStudents) {
        const parsed: unknown = JSON.parse(savedStudents);
        setStudentCount(Array.isArray(parsed) ? parsed.length : 0);
      } else {
        setStudentCount(0);
      }

      const savedHour = await AsyncStorage.getItem(
        "@my_first_mobile_app_reminder_hour"
      );
      const savedMinute = await AsyncStorage.getItem(
        "@my_first_mobile_app_reminder_minute"
      );

      if (savedHour !== null) setReminderHour(savedHour);
      if (savedMinute !== null) setReminderMinute(savedMinute);

      setReminderScheduled(await isDailyReminderScheduled());    } catch (error) {
      console.error("Settings loading error:", error);
      Alert.alert("Error", "Could not load application settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

  // Save notification preference
  const toggleNotifications = async (value: boolean) => {
    const previousValue = notifications;

    setNotifications(value);
    setUpdatingNotifications(true);

    try {
      await AsyncStorage.setItem(
        NOTIFICATIONS_KEY,
        String(value)
      );
    } catch (error) {
      console.error("Notification setting error:", error);
      setNotifications(previousValue);

      Alert.alert(
        "Error",
        "Could not save notification preference."
      );
    } finally {
      setUpdatingNotifications(false);
    }
  };

  // Save daily attendance reminder
  const saveDailyReminder = async () => {
    if (!notifications) {
      Alert.alert(
        "Notifications Disabled",
        "Please enable Notifications first."
      );
      return;
    }

    const hour = Number(reminderHour);
    const minute = Number(reminderMinute);

    if (
      !/^\d{1,2}$/.test(reminderHour) ||
      !/^\d{1,2}$/.test(reminderMinute) ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      Alert.alert(
        "Invalid Time",
        "Enter a valid time. Hour: 00-23, Minute: 00-59."
      );
      return;
    }

    try {
      setSchedulingReminder(true);

      const success = await scheduleDailyAttendanceReminder(
        hour,
        minute
      );

      if (!success) {
        Alert.alert(
          "Permission Required",
          "Please allow notifications in your device settings."
        );
        return;
      }

      const formattedHour = String(hour).padStart(2, "0");
      const formattedMinute = String(minute).padStart(2, "0");

      setReminderHour(formattedHour);
      setReminderMinute(formattedMinute);

      await AsyncStorage.setItem(
        "@my_first_mobile_app_reminder_hour",
        formattedHour
      );

      await AsyncStorage.setItem(
        "@my_first_mobile_app_reminder_minute",
        formattedMinute
      );

      setReminderScheduled(true);

      Alert.alert(
        "Reminder Saved",
        `Daily attendance reminder set for ${formattedHour}:${formattedMinute}.`
      );
    } catch (error) {
      console.error("Reminder scheduling error:", error);
      Alert.alert("Error", "Could not schedule the reminder.");
    } finally {
      setSchedulingReminder(false);
    }
  };

  // Send a test notification
  const handleTestNotification = async () => {
    if (!notifications) {
      Alert.alert(
        "Notifications Disabled",
        "Please enable Notifications first."
      );
      return;
    }

    const success = await sendInstantNotification(
      "Test Notification",
      "Your student management notifications are working!"
    );

    Alert.alert(
      success ? "Success" : "Notification Failed",
      success
        ? "A test notification has been sent."
        : "Please check notification permission on your device."
    );
  };

  // Cancel daily reminder
  const handleCancelReminder = async () => {
    await cancelDailyAttendanceReminder();
    setReminderScheduled(false);

    Alert.alert(
      "Reminder Cancelled",
      "Your daily attendance reminder has been cancelled."
    );
  };

  // Update application theme
  const toggleDarkMode = async (value: boolean) => {
    setUpdatingTheme(true);

    try {
      await setDarkMode(value);

      Alert.alert(
        "Theme Updated",
        value
          ? "Dark mode is now enabled."
          : "Light mode is now enabled."
      );
    } catch (error) {
      console.error("Theme setting error:", error);
      Alert.alert("Error", "Could not save theme preference.");
    } finally {
      setUpdatingTheme(false);
    }
  };

  // Change account password
  const handleChangePassword = async () => {
    if (changingPassword) return;

    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert("Missing Information", "Please complete all password fields.");
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert(
        "Invalid Password",
        "Your new password must contain at least 6 characters."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert(
        "Password Mismatch",
        "New password and confirmation password do not match."
      );
      return;
    }

    if (currentPassword === newPassword) {
      Alert.alert(
        "Invalid Password",
        "Your new password must be different from your current password."
      );
      return;
    }

    try {
      setChangingPassword(true);

      await changePassword(currentPassword, newPassword);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);

      Alert.alert(
        "Success",
        "Your password has been changed successfully."
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not change your password.";

      Alert.alert("Password Change Failed", message);
    } finally {
      setChangingPassword(false);
    }
  };

  // Delete all student records
  const clearStudents = () => {
    if (deletingStudents) return;

    Alert.alert(
      "Clear Student Data",
      `You currently have ${studentCount} student records. Are you sure you want to permanently delete all of them?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete All",
          style: "destructive",
          onPress: async () => {
            try {
              setDeletingStudents(true);

              await AsyncStorage.setItem(
                STUDENTS_KEY,
                JSON.stringify([] as Student[])
              );

              setStudentCount(0);

              Alert.alert(
                "Success",
                "All student records have been deleted."
              );

              router.replace("/home");
            } catch (error) {
              console.error("Delete student data error:", error);

              Alert.alert(
                "Error",
                "Could not delete student data."
              );
            } finally {
              setDeletingStudents(false);
            }
          },
        },
      ]
    );
  };

  // Reset preferences
  const resetSettings = () => {
    Alert.alert(
      "Reset Preferences",
      "Restore notification and theme preferences to their default values?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            try {
              await cancelDailyAttendanceReminder();

              await AsyncStorage.multiRemove([
                NOTIFICATIONS_KEY,
                "@my_first_mobile_app_reminder_hour",
                "@my_first_mobile_app_reminder_minute",
              ]);

              await setDarkMode(false);

              setNotifications(true);
              setReminderHour("08");
              setReminderMinute("00");
              setReminderScheduled(false);

              Alert.alert(
                "Success",
                "Your preferences have been restored to default settings."
              );
            } catch (error) {
              console.error("Reset settings error:", error);

              Alert.alert(
                "Error",
                "Could not reset application preferences."
              );
            }
          },
        },
      ]
    );
  };

  // Loading screen
  if (loading || isThemeLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
        />

        <ActivityIndicator
          size="large"
          color={colors.primary}
        />

        <Text style={styles.loadingText}>
          Loading settings...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <Text style={styles.headerLabel}>
                APPLICATION CONTROL
              </Text>

              <Text style={styles.heading}>
                Settings
              </Text>

              <Text style={styles.subtitle}>
                Manage your account and application preferences.
              </Text>
            </View>

            <View style={styles.headerIcon}>
              <Text style={styles.headerEmoji}>⚙️</Text>
            </View>
          </View>

          {/* Account Summary */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <View style={styles.summaryTextContainer}>
                <Text style={styles.summaryLabel}>
                  CURRENT ACCOUNT
                </Text>

                <Text style={styles.accountEmail}>
                  {userEmail || "No account email"}
                </Text>

                <Text style={styles.summaryDescription}>
                  Your application account
                </Text>
              </View>

              <View style={styles.summaryIcon}>
                <Text style={styles.summaryEmoji}>👤</Text>
              </View>
            </View>
          </View>

          {/* Account Security */}
          <Text style={styles.sectionTitle}>
            Account Security
          </Text>

          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <View style={styles.settingIcon}>
                <Text style={styles.settingEmoji}>🔐</Text>
              </View>

              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>
                  Change Password
                </Text>

                <Text style={styles.description}>
                  Update your account password.
                </Text>
              </View>
            </View>

            <View style={styles.formDivider} />

            <Text style={styles.inputLabel}>
              Current Password
            </Text>

            <View style={styles.passwordInputContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Enter current password"
                placeholderTextColor={colors.secondaryText}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry={!showCurrentPassword}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Pressable
                onPress={() =>
                  setShowCurrentPassword(!showCurrentPassword)
                }
                style={styles.showPasswordButton}
              >
                <Text style={styles.showPasswordText}>
                  {showCurrentPassword ? "Hide" : "Show"}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>
              New Password
            </Text>

            <View style={styles.passwordInputContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Enter new password"
                placeholderTextColor={colors.secondaryText}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNewPassword}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Pressable
                onPress={() =>
                  setShowNewPassword(!showNewPassword)
                }
                style={styles.showPasswordButton}
              >
                <Text style={styles.showPasswordText}>
                  {showNewPassword ? "Hide" : "Show"}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>
              Confirm New Password
            </Text>

            <View style={styles.passwordInputContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Confirm new password"
                placeholderTextColor={colors.secondaryText}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Pressable
                onPress={() =>
                  setShowConfirmPassword(!showConfirmPassword)
                }
                style={styles.showPasswordButton}
              >
                <Text style={styles.showPasswordText}>
                  {showConfirmPassword ? "Hide" : "Show"}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.passwordHint}>
              Password must contain at least 6 characters.
            </Text>

            <Pressable
              style={[
                styles.primaryButton,
                changingPassword && styles.disabledButton,
              ]}
              onPress={handleChangePassword}
              disabled={changingPassword}
            >
              {changingPassword ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  Change Password
                </Text>
              )}
            </Pressable>
          </View>

          {/* Preferences */}
          <Text style={styles.sectionTitle}>
            Preferences
          </Text>

          <View style={styles.card}>
            {/* Notifications */}
            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Text style={styles.settingEmoji}>🔔</Text>
              </View>

              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>
                  Notifications
                </Text>

                <Text style={styles.description}>
                  Save your notification preference.
                </Text>
              </View>

              {updatingNotifications ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Switch
                  value={notifications}
                  onValueChange={toggleNotifications}
                  trackColor={{
                    false: "#CBD5E1",
                    true: "#93C5FD",
                  }}
                  thumbColor={
                    notifications ? "#2563EB" : "#F8FAFC"
                  }
                />
              )}
            </View>

            <View style={styles.divider} />

            <View style={styles.formDivider} />

            <Text style={styles.inputLabel}>
              Daily Attendance Reminder
            </Text>

            <Text style={styles.description}>
              Choose when you want to receive your daily attendance reminder.
            </Text>

            <View style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              marginTop: 12,
            }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Hour (00-23)</Text>
                <TextInput
                  style={styles.passwordInput}
                  value={reminderHour}
                  onChangeText={setReminderHour}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="08"
                  placeholderTextColor={colors.secondaryText}
                />
              </View>

              <Text style={{
                fontSize: 22,
                fontWeight: "900",
                color: colors.heading,
                marginTop: 18,
              }}>:</Text>

              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Minute (00-59)</Text>
                <TextInput
                  style={styles.passwordInput}
                  value={reminderMinute}
                  onChangeText={setReminderMinute}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="00"
                  placeholderTextColor={colors.secondaryText}
                />
              </View>
            </View>

            <Pressable
              style={[
                styles.primaryButton,
                schedulingReminder && styles.disabledButton,
              ]}
              onPress={saveDailyReminder}
              disabled={schedulingReminder}
            >
              {schedulingReminder ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  Save Daily Reminder
                </Text>
              )}
            </Pressable>

            <Pressable
              style={styles.generalRow}
              onPress={handleTestNotification}
            >
              <Text style={{
                color: colors.primary,
                fontSize: 12,
                fontWeight: "900",
              }}>
                Send Test Notification
              </Text>
            </Pressable>

            {reminderScheduled && (
              <Pressable
                style={styles.deleteButton}
                onPress={handleCancelReminder}
              >
                <Text style={styles.deleteButtonText}>
                  Cancel Daily Reminder
                </Text>
              </Pressable>
            )}
            {/* Dark Mode */}
            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Text style={styles.settingEmoji}>🌙</Text>
              </View>

              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>
                  Dark Mode
                </Text>

                <Text style={styles.description}>
                  Apply dark colors throughout the application.
                </Text>
              </View>

              {updatingTheme ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Switch
                  value={isDark}
                  onValueChange={toggleDarkMode}
                  trackColor={{
                    false: "#CBD5E1",
                    true: "#93C5FD",
                  }}
                  thumbColor={
                    isDark ? "#2563EB" : "#F8FAFC"
                  }
                />
              )}
            </View>

            <View style={styles.preferenceNote}>
              <Text style={styles.preferenceNoteText}>
                Your preferences are saved automatically on this device.
              </Text>
            </View>
          </View>

          {/* Data Management */}
          <Text style={styles.sectionTitle}>
            Data Management
          </Text>

          <View style={styles.card}>
            <View style={styles.settingRow}>
              <View style={[styles.settingIcon, styles.dangerIcon]}>
                <Text style={styles.settingEmoji}>🗑️</Text>
              </View>

              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>
                  Clear Student Data
                </Text>

                <Text style={styles.description}>
                  Permanently delete all saved student records.
                </Text>
              </View>
            </View>

            <View style={styles.studentCountRow}>
              <Text style={styles.studentCountLabel}>
                Total Student Records
              </Text>

              <Text style={styles.studentCountValue}>
                {studentCount}
              </Text>
            </View>

            <Pressable
              style={[
                styles.deleteButton,
                deletingStudents && styles.disabledButton,
              ]}
              onPress={clearStudents}
              disabled={deletingStudents}
            >
              {deletingStudents ? (
                <ActivityIndicator color="#DC2626" />
              ) : (
                <Text style={styles.deleteButtonText}>
                  Delete All Student Records
                </Text>
              )}
            </Pressable>
          </View>

          {/* General */}
          <Text style={styles.sectionTitle}>
            General
          </Text>

          <View style={styles.card}>
            <Pressable
              style={styles.generalRow}
              onPress={resetSettings}
            >
              <View style={styles.settingIcon}>
                <Text style={styles.settingEmoji}>🔄</Text>
              </View>

              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>
                  Reset Preferences
                </Text>

                <Text style={styles.description}>
                  Restore default application preferences.
                </Text>
              </View>

              <Text style={styles.arrow}>›</Text>
            </Pressable>
          </View>

          {/* About Application */}
          <Text style={styles.sectionTitle}>
            About Application
          </Text>

          <View style={styles.aboutCard}>
            <View style={styles.aboutLogo}>
              <Text style={styles.aboutLogoText}>🎓</Text>
            </View>

            <Text style={styles.aboutTitle}>
              My First Mobile App
            </Text>

            <Text style={styles.aboutDescription}>
              Student Management Application
            </Text>

            <View style={styles.aboutDivider} />

            <AboutRow
              label="Version"
              value="1.0.0"
              colors={colors}
            />

            <AboutRow
              label="Framework"
              value="React Native + Expo"
              colors={colors}
            />

            <AboutRow
              label="Storage"
              value="AsyncStorage"
              colors={colors}
            />

            <AboutRow
              label="Platform"
              value="Mobile Application"
              colors={colors}
            />
          </View>

          <Text style={styles.footer}>
            Made with React Native and Expo
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

// Reusable About Information Row
function AboutRow({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View style={aboutStyles.row}>
      <Text
        style={[
          aboutStyles.label,
          { color: colors.secondaryText },
        ]}
      >
        {label}
      </Text>

      <Text
        style={[
          aboutStyles.value,
          { color: colors.heading },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const aboutStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 12,
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
  },
  value: {
    fontSize: 11,
    fontWeight: "800",
  },
});

// Main Styles
function createStyles(
  colors: ReturnType<typeof useTheme>["colors"],
  isDark: boolean
) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    keyboardContainer: {
      flex: 1,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
    },
    loadingText: {
      marginTop: 12,
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    scrollContent: {
      padding: 20,
      paddingBottom: 30,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 10,
      marginBottom: 22,
    },
    headerContent: {
      flex: 1,
    },
    headerLabel: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.2,
    },
    heading: {
      fontSize: 29,
      fontWeight: "900",
      marginTop: 5,
      color: colors.heading,
    },
    subtitle: {
      fontSize: 12,
      marginTop: 5,
      color: colors.text,
      lineHeight: 18,
    },
    headerIcon: {
      width: 49,
      height: 49,
      borderRadius: 15,
      backgroundColor: isDark ? "#1E3A5F" : "#DBEAFE",
      justifyContent: "center",
      alignItems: "center",
      marginLeft: 10,
    },
    headerEmoji: {
      fontSize: 24,
    },
    summaryCard: {
      backgroundColor: "#1D4ED8",
      borderRadius: 19,
      padding: 20,
      marginBottom: 25,
    },
    summaryTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    summaryTextContainer: {
      flex: 1,
      marginRight: 10,
    },
    summaryLabel: {
      color: "#BFDBFE",
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1,
    },
    accountEmail: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "900",
      marginTop: 8,
    },
    summaryDescription: {
      color: "#DBEAFE",
      fontSize: 11,
      marginTop: 5,
    },
    summaryIcon: {
      width: 55,
      height: 55,
      borderRadius: 17,
      backgroundColor: "#3B82F6",
      justifyContent: "center",
      alignItems: "center",
    },
    summaryEmoji: {
      fontSize: 27,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: "900",
      marginBottom: 12,
      marginTop: 3,
      color: colors.heading,
    },
    card: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 17,
      padding: 17,
      marginBottom: 23,
      elevation: 2,
      shadowColor: "#0F172A",
      shadowOpacity: 0.04,
      shadowRadius: 9,
      shadowOffset: { width: 0, height: 3 },
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
    },
    settingRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 9,
    },
    settingIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: isDark ? "#263B59" : "#EFF6FF",
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    settingEmoji: {
      fontSize: 19,
    },
    settingInfo: {
      flex: 1,
      marginRight: 8,
    },
    settingTitle: {
      fontSize: 13,
      fontWeight: "900",
      color: colors.heading,
    },
    description: {
      fontSize: 10,
      marginTop: 5,
      lineHeight: 16,
      color: colors.text,
    },
    formDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 16,
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.heading,
      marginBottom: 8,
      marginTop: 13,
    },
    passwordInputContainer: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      backgroundColor: colors.input,
      paddingHorizontal: 12,
    },
    passwordInput: {
      flex: 1,
      color: colors.text,
      fontSize: 12,
      paddingVertical: 12,
    },
    showPasswordButton: {
      paddingVertical: 10,
      paddingLeft: 10,
    },
    showPasswordText: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.primary,
    },
    passwordHint: {
      fontSize: 10,
      color: colors.secondaryText,
      marginTop: 10,
      lineHeight: 15,
    },
    primaryButton: {
      backgroundColor: colors.primary,
      minHeight: 47,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 17,
      paddingHorizontal: 15,
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "900",
    },
    divider: {
      height: 1,
      marginVertical: 10,
      backgroundColor: colors.border,
    },
    preferenceNote: {
      backgroundColor: isDark ? "#1E3A5F" : "#EFF6FF",
      borderRadius: 9,
      padding: 10,
      marginTop: 12,
    },
    preferenceNoteText: {
      color: isDark ? "#BFDBFE" : "#1D4ED8",
      fontSize: 10,
      fontWeight: "600",
      lineHeight: 16,
    },
    dangerIcon: {
      backgroundColor: isDark ? "#451A1A" : "#FEE2E2",
    },
    studentCountRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 14,
      marginTop: 10,
    },
    studentCountLabel: {
      color: colors.secondaryText,
      fontSize: 11,
      fontWeight: "700",
    },
    studentCountValue: {
      color: colors.heading,
      fontSize: 17,
      fontWeight: "900",
    },
    deleteButton: {
      backgroundColor: isDark ? "#451A1A" : "#FEF2F2",
      borderWidth: 1,
      borderColor: isDark ? "#7F1D1D" : "#FECACA",
      padding: 13,
      borderRadius: 10,
      alignItems: "center",
      marginTop: 14,
    },
    deleteButtonText: {
      color: "#DC2626",
      fontWeight: "900",
      fontSize: 11,
    },
    disabledButton: {
      opacity: 0.6,
    },
    generalRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 5,
    },
    arrow: {
      color: colors.secondaryText,
      fontSize: 26,
      marginLeft: 5,
    },
    aboutCard: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 17,
      padding: 20,
      alignItems: "center",
      marginBottom: 15,
      elevation: 2,
      shadowColor: "#0F172A",
      shadowOpacity: 0.04,
      shadowRadius: 9,
      shadowOffset: { width: 0, height: 3 },
    },
    aboutLogo: {
      width: 58,
      height: 58,
      borderRadius: 17,
      backgroundColor: isDark ? "#1E3A5F" : "#DBEAFE",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 12,
    },
    aboutLogoText: {
      fontSize: 29,
    },
    aboutTitle: {
      fontSize: 16,
      fontWeight: "900",
      color: colors.heading,
    },
    aboutDescription: {
      fontSize: 11,
      marginTop: 5,
      color: colors.text,
    },
    aboutDivider: {
      height: 1,
      width: "100%",
      marginVertical: 17,
      backgroundColor: colors.border,
    },
    footer: {
      textAlign: "center",
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 5,
      marginBottom: 10,
    },
  });
}




