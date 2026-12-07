import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  StatusBar,
  ActivityIndicator,
  Keyboard,
  Image,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";

import AppBottomTabs from "../components/app-bottom-tabs";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

const PROFILE_NAME_KEY = "@my_first_mobile_app_profile_name";
const PROFILE_PHOTO_KEY = "@my_first_mobile_app_profile_photo";

export default function ProfileScreen() {
  const { userEmail, isLoggedIn, isLoading, logout } = useAuth();
  const { isDark, colors, isThemeLoading } = useTheme();

  const [displayName, setDisplayName] = useState("Student Manager");
  const [editName, setEditName] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);

  // Load saved profile information.
  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const [savedName, savedPhoto] = await Promise.all([
          AsyncStorage.getItem(PROFILE_NAME_KEY),
          AsyncStorage.getItem(PROFILE_PHOTO_KEY),
        ]);

        if (!active) return;

        if (savedName) setDisplayName(savedName);
        if (savedPhoto) setProfilePhoto(savedPhoto);
      } catch (error) {
        console.error("Profile loading error:", error);
      }
    };

    loadProfile();

    return () => {
      active = false;
    };
  }, []);

  // Protect the profile screen from logged-out users.
  useEffect(() => {
    if (!isLoading && !isLoggedIn) {
      router.replace("/");
    }
  }, [isLoading, isLoggedIn]);

  const styles = createStyles(colors, isDark);

  const emailInitial =
    userEmail?.trim().charAt(0).toUpperCase() || "S";

  // Choose a profile photo.
  const chooseProfilePhoto = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow photo library access to choose a profile picture."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.length) return;

      setPhotoLoading(true);

      const selectedUri = result.assets[0].uri;

      await AsyncStorage.setItem(PROFILE_PHOTO_KEY, selectedUri);
      setProfilePhoto(selectedUri);

      Alert.alert(
        "Success",
        "Your profile photo has been updated successfully."
      );
    } catch (error) {
      console.error("Photo selection error:", error);
      Alert.alert("Error", "Could not update your profile photo.");
    } finally {
      setPhotoLoading(false);
    }
  };

  // Remove profile photo.
  const removeProfilePhoto = () => {
    Alert.alert(
      "Remove Photo",
      "Are you sure you want to remove your profile photo?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await AsyncStorage.removeItem(PROFILE_PHOTO_KEY);
              setProfilePhoto(null);
              Alert.alert("Success", "Profile photo removed.");
            } catch (error) {
              console.error("Photo removal error:", error);
              Alert.alert("Error", "Could not remove profile photo.");
            }
          },
        },
      ]
    );
  };

  // Show profile photo actions.
  const showPhotoOptions = () => {
    Alert.alert("Profile Photo", "Choose an action", [
      {
        text: "Choose from Gallery",
        onPress: chooseProfilePhoto,
      },
      ...(profilePhoto
        ? [
            {
              text: "Remove Photo",
              style: "destructive" as const,
              onPress: removeProfilePhoto,
            },
          ]
        : []),
      { text: "Cancel", style: "cancel" },
    ]);
  };

  // Start editing display name.
  const startEditing = () => {
    setEditName(displayName);
    setEditing(true);
  };

  // Save updated profile name.
  const saveProfile = async () => {
    const cleanName = editName.trim();

    if (cleanName.length < 3) {
      Alert.alert(
        "Invalid Name",
        "Display name must contain at least 3 characters."
      );
      return;
    }

    try {
      setSaving(true);

      await AsyncStorage.setItem(PROFILE_NAME_KEY, cleanName);

      setDisplayName(cleanName);
      setEditing(false);
      Keyboard.dismiss();

      Alert.alert("Success", "Your profile name has been updated.");
    } catch (error) {
      console.error("Profile save error:", error);
      Alert.alert("Error", "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const cancelEditing = () => {
    setEditing(false);
    setEditName("");
    Keyboard.dismiss();
  };

  // Logout confirmation.
  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            await logout();
            router.replace("/");
          } catch (error) {
            console.error("Logout error:", error);
            Alert.alert("Error", "Could not logout. Please try again.");
          }
        },
      },
    ]);
  };

  if (isLoading || isThemeLoading || !isLoggedIn) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  const information = [
    {
      icon: "✉️",
      label: "Email Address",
      value: userEmail || "Not available",
    },
    {
      icon: "🛡️",
      label: "Account Type",
      value: "Practice Account",
    },
    {
      icon: "📱",
      label: "Application",
      value: "My First Mobile App",
    },
    {
      icon: "⚙️",
      label: "Technology",
      value: "React Native + Expo",
    },
    {
      icon: "💾",
      label: "Data Storage",
      value: "Local Device Storage",
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Page Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={styles.headerLabel}>ACCOUNT MANAGEMENT</Text>
            <Text style={styles.heading}>My Profile</Text>
            <Text style={styles.subtitle}>
              Manage your personal account information.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Text style={styles.headerIconText}>👤</Text>
          </View>
        </View>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <Pressable
              style={styles.avatarContainer}
              onPress={showPhotoOptions}
              disabled={photoLoading}
            >
              {profilePhoto ? (
                <Image
                  source={{ uri: profilePhoto }}
                  style={styles.avatarImage}
                  onError={() => {
                    setProfilePhoto(null);
                    AsyncStorage.removeItem(PROFILE_PHOTO_KEY).catch(
                      console.error
                    );
                  }}
                />
              ) : (
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{emailInitial}</Text>
                </View>
              )}

              <View style={styles.cameraBadge}>
                {photoLoading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.cameraBadgeText}>📷</Text>
                )}
              </View>
            </Pressable>

            <View style={styles.statusBadge}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>ACTIVE</Text>
            </View>
          </View>

          <Text style={styles.photoHint}>
            Tap your profile photo to change it
          </Text>

          {editing ? (
            <View style={styles.editSection}>
              <Text style={styles.inputLabel}>Display Name</Text>

              <TextInput
                style={styles.nameInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter your name"
                placeholderTextColor={colors.secondaryText}
                maxLength={40}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={saveProfile}
              />

              <View style={styles.editActions}>
                <Pressable
                  style={styles.cancelButton}
                  onPress={cancelEditing}
                  disabled={saving}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.saveButton,
                    saving && styles.disabledButton,
                  ]}
                  onPress={saveProfile}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveButtonText}>Save Changes</Text>
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.profileName}>{displayName}</Text>

              <Text style={styles.profileRole}>
                Application Administrator
              </Text>

              <Text style={styles.profileEmail}>
                {userEmail || "No email available"}
              </Text>

              <Pressable
                style={styles.editButton}
                onPress={startEditing}
              >
                <Text style={styles.editButtonText}>
                  ✎ Edit Display Name
                </Text>
              </Pressable>
            </>
          )}

          <View style={styles.profileDivider} />

          <View style={styles.accountStatusRow}>
            <View>
              <Text style={styles.accountStatusLabel}>
                Account Status
              </Text>
              <Text style={styles.accountStatusValue}>Signed In</Text>
            </View>

            <Text style={styles.accountStatusIcon}>✓</Text>
          </View>
        </View>

        {/* Account Information */}
        <Text style={styles.sectionTitle}>Account Information</Text>

        <View style={styles.infoCard}>
          {information.map((item, index) => (
            <React.Fragment key={item.label}>
              <View style={styles.infoRow}>
                <View style={styles.infoIcon}>
                  <Text>{item.icon}</Text>
                </View>

                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>{item.label}</Text>
                  <Text style={styles.infoValue}>{item.value}</Text>
                </View>
              </View>

              {index < information.length - 1 && (
                <View style={styles.infoDivider} />
              )}
            </React.Fragment>
          ))}
        </View>

        {/* Security Information */}
        <View style={styles.securityCard}>
          <Text style={styles.securityIcon}>🔒</Text>

          <View style={styles.securityContent}>
            <Text style={styles.securityTitle}>Account Security</Text>

            <Text style={styles.securityText}>
              This is a practice account. Your profile name, profile photo,
              and login session are stored locally on this device. No remote
              authentication server is connected yet.
            </Text>
          </View>
        </View>

        {/* Logout */}
        <Pressable
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <Text style={styles.logoutIcon}>↪</Text>
          <Text style={styles.logoutButtonText}>Sign Out</Text>
        </Pressable>

        <Text style={styles.versionText}>
          My First Mobile App • Version 1.0.0
        </Text>
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"],
  isDark: boolean
) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
    },
    loadingText: {
      fontSize: 14,
      marginTop: 12,
      fontWeight: "600",
      color: colors.secondaryText,
    },
    scrollContent: {
      padding: 20,
      paddingBottom: 30,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 10,
      marginBottom: 22,
    },
    headerContent: {
      flex: 1,
    },
    headerLabel: {
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.3,
      color: colors.primary,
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
      color: colors.secondaryText,
    },
    headerIcon: {
      width: 48,
      height: 48,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: isDark ? "#1E3A5F" : "#DBEAFE",
    },
    headerIconText: {
      fontSize: 23,
    },
    profileCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 22,
      marginBottom: 25,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: 3,
      shadowColor: "#000000",
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 5 },
    },
    profileTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    avatarContainer: {
      width: 82,
      height: 82,
      position: "relative",
    },
    avatar: {
      width: 82,
      height: 82,
      borderRadius: 25,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 3,
      borderColor: colors.border,
      backgroundColor: isDark ? "#1E3A5F" : "#DBEAFE",
    },
    avatarImage: {
      width: 82,
      height: 82,
      borderRadius: 25,
      borderWidth: 3,
      borderColor: colors.border,
    },
    avatarText: {
      fontSize: 35,
      fontWeight: "900",
      color: colors.primary,
    },
    cameraBadge: {
      position: "absolute",
      right: -5,
      bottom: -5,
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: "#2563EB",
      borderWidth: 2,
      borderColor: colors.card,
      justifyContent: "center",
      alignItems: "center",
    },
    cameraBadgeText: {
      fontSize: 14,
    },
    photoHint: {
      fontSize: 10,
      marginTop: 10,
      color: colors.secondaryText,
    },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 20,
      backgroundColor: isDark ? "#123B2A" : "#DCFCE7",
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: "#16A34A",
      marginRight: 6,
    },
    statusText: {
      fontSize: 9,
      fontWeight: "900",
      color: isDark ? "#86EFAC" : "#15803D",
    },
    profileName: {
      fontSize: 22,
      fontWeight: "900",
      marginTop: 17,
      color: colors.heading,
    },
    profileRole: {
      fontSize: 12,
      fontWeight: "700",
      marginTop: 5,
      color: colors.primary,
    },
    profileEmail: {
      fontSize: 12,
      marginTop: 9,
      color: colors.secondaryText,
    },
    editButton: {
      alignSelf: "flex-start",
      paddingHorizontal: 15,
      paddingVertical: 10,
      borderRadius: 10,
      marginTop: 17,
      backgroundColor: isDark ? "#1E3A5F" : "#EFF6FF",
    },
    editButtonText: {
      fontSize: 12,
      fontWeight: "800",
      color: isDark ? "#93C5FD" : "#1D4ED8",
    },
    editSection: {
      marginTop: 18,
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: "800",
      marginBottom: 8,
      color: colors.text,
    },
    nameInput: {
      backgroundColor: colors.input,
      borderColor: colors.border,
      color: colors.heading,
      borderWidth: 1,
      borderRadius: 11,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
    },
    editActions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      marginTop: 12,
      gap: 9,
    },
    cancelButton: {
      backgroundColor: colors.border,
      paddingHorizontal: 15,
      paddingVertical: 11,
      borderRadius: 9,
    },
    cancelButtonText: {
      color: colors.text,
      fontWeight: "800",
      fontSize: 11,
    },
    saveButton: {
      minWidth: 110,
      alignItems: "center",
      paddingHorizontal: 15,
      paddingVertical: 11,
      borderRadius: 9,
      backgroundColor: "#2563EB",
    },
    saveButtonText: {
      color: "#FFFFFF",
      fontWeight: "800",
      fontSize: 11,
    },
    disabledButton: {
      opacity: 0.6,
    },
    profileDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 20,
    },
    accountStatusRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    accountStatusLabel: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.secondaryText,
    },
    accountStatusValue: {
      fontSize: 13,
      fontWeight: "900",
      marginTop: 4,
      color: isDark ? "#86EFAC" : "#15803D",
    },
    accountStatusIcon: {
      color: "#16A34A",
      fontSize: 22,
      fontWeight: "900",
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: "900",
      marginBottom: 13,
      color: colors.heading,
    },
    infoCard: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 17,
      paddingHorizontal: 16,
      paddingVertical: 5,
      marginBottom: 20,
      elevation: 2,
      shadowColor: "#000000",
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 15,
    },
    infoIcon: {
      width: 39,
      height: 39,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 13,
      backgroundColor: isDark ? "#263B59" : "#EFF6FF",
    },
    infoContent: {
      flex: 1,
    },
    infoLabel: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.secondaryText,
    },
    infoValue: {
      fontSize: 13,
      fontWeight: "800",
      marginTop: 4,
      color: colors.text,
    },
    infoDivider: {
      height: 1,
      backgroundColor: colors.border,
    },
    securityCard: {
      backgroundColor: isDark ? "#1E3A5F" : "#EFF6FF",
      borderRadius: 15,
      padding: 16,
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: 20,
    },
    securityIcon: {
      fontSize: 23,
      marginRight: 12,
    },
    securityContent: {
      flex: 1,
    },
    securityTitle: {
      fontSize: 13,
      fontWeight: "900",
      color: isDark ? "#93C5FD" : "#1D4ED8",
    },
    securityText: {
      fontSize: 11,
      lineHeight: 18,
      marginTop: 6,
      color: colors.text,
    },
    logoutButton: {
      backgroundColor: isDark ? "#451A1A" : "#FEF2F2",
      borderWidth: 1,
      borderColor: isDark ? "#7F1D1D" : "#FECACA",
      borderRadius: 13,
      padding: 15,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
    },
    logoutIcon: {
      color: "#DC2626",
      fontSize: 19,
      marginRight: 9,
      fontWeight: "900",
    },
    logoutButtonText: {
      color: "#DC2626",
      fontSize: 13,
      fontWeight: "900",
    },
    versionText: {
      textAlign: "center",
      fontSize: 10,
      marginTop: 20,
      marginBottom: 5,
      color: colors.secondaryText,
    },
  });
}