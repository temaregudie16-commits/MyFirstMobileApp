
import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
  StatusBar,
  Linking,
  Alert,
  RefreshControl,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";

import { useTheme } from "../context/ThemeContext";
import AppBottomTabs from "../components/app-bottom-tabs";

type ApiUser = {
  id: number;
  name: string;
  username: string;
  email: string;
  phone: string;
  website: string;
  address: {
    street: string;
    suite: string;
    city: string;
    zipcode: string;
  };
  company: {
    name: string;
    catchPhrase: string;
    bs: string;
  };
};

export default function ApiUserDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();

  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const { colors, isDark, isThemeLoading } = useTheme();

  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadUser = useCallback(async (isRefresh = false) => {
    if (!id || !/^\d+$/.test(id)) {
      setError("Invalid user ID.");
      setUser(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await fetch(
        `https://jsonplaceholder.typicode.com/users/${id}`
      );

      if (!response.ok) {
        throw new Error("Unable to load user details.");
      }

      const data: ApiUser = await response.json();

      if (!data || !data.id) {
        throw new Error("User not found.");
      }

      setUser(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
      setUser(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    loadUser();

    return () => {
      // Prevent unnecessary updates when the screen unmounts.
    };
  }, [loadUser]);

  const openLink = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);

      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert("Unable to open", "This link cannot be opened.");
      }
    } catch {
      Alert.alert("Error", "Unable to open this link.");
    }
  };

  const styles = createStyles(colors);

  if (isThemeLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
        />

        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.message}>Loading user details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
        />

        <View style={styles.center}>
          <Text style={styles.errorTitle}>Unable to load user</Text>

          <Text style={styles.message}>
            {error || "User not found."}
          </Text>

          <Pressable
            style={styles.primaryButton}
            onPress={() => loadUser()}
          >
            <Text style={styles.primaryButtonText}>Try Again</Text>
          </Pressable>

          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backText}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadUser(true)}
            tintColor={colors.primary}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backText}>â† Back to API Users</Text>
          </Pressable>

          <Text style={styles.pageTitle}>User Details</Text>
          <Text style={styles.pageSubtitle}>
            Complete information about this API user
          </Text>
        </View>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user.name.charAt(0).toUpperCase()}
            </Text>
          </View>

          <Text style={styles.name}>{user.name}</Text>

          <Text style={styles.username}>
            @{user.username}
          </Text>

          <View style={styles.companyBadge}>
            <Text style={styles.companyBadgeText}>
              {user.company.name}
            </Text>
          </View>

          <Text style={styles.userId}>API User ID: {user.id}</Text>
        </View>

        {/* Contact Information */}
        <SectionTitle title="Contact Information" />

        <Detail
          label="Email Address"
          value={user.email}
          onPress={() => openLink(`mailto:${user.email}`)}
          actionLabel="Open email"
        />

        <Detail
          label="Phone Number"
          value={user.phone}
          onPress={() => openLink(`tel:${user.phone}`)}
          actionLabel="Call"
        />

        <Detail
          label="Website"
          value={user.website}
          onPress={() =>
            openLink(
              user.website.startsWith("http")
                ? user.website
                : `https://${user.website}`
            )
          }
          actionLabel="Visit website"
        />

        {/* Address Information */}
        <SectionTitle title="Address Information" />

        <Detail label="Street" value={user.address.street} />
        <Detail label="Suite" value={user.address.suite} />
        <Detail label="City" value={user.address.city} />
        <Detail label="Zip Code" value={user.address.zipcode} />

        {/* Company Information */}
        <SectionTitle title="Company Information" />

        <Detail label="Company Name" value={user.company.name} />
        <Detail label="Catch Phrase" value={user.company.catchPhrase} />
        <Detail label="Business" value={user.company.bs} />

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Data provided by JSONPlaceholder API
          </Text>
        </View>
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

// Section Heading
function SectionTitle({ title }: { title: string }) {
  const { colors } = useTheme();

  return (
    <Text
      style={[
        stylesSection.title,
        {
          color: colors.heading,
          borderBottomColor: colors.border,
        },
      ]}
    >
      {title}
    </Text>
  );
}

const stylesSection = StyleSheet.create({
  title: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 22,
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
});

// Information Card
function Detail({
  label,
  value,
  onPress,
  actionLabel,
}: {
  label: string;
  value: string;
  onPress?: () => void;
  actionLabel?: string;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      style={[
        stylesDetail.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
      onPress={onPress}
      disabled={!onPress}
    >
      <Text style={[stylesDetail.label, { color: colors.secondaryText }]}>
        {label}
      </Text>

      <View style={stylesDetail.valueRow}>
        <Text
          style={[
            stylesDetail.value,
            { color: colors.text },
          ]}
        >
          {value || "Not available"}
        </Text>

        {actionLabel && (
          <Text style={[stylesDetail.action, { color: colors.primary }]}>
            {actionLabel}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const stylesDetail = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 13,
    padding: 15,
    marginBottom: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 7,
  },
  valueRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  value: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
  },
  action: {
    fontSize: 12,
    fontWeight: "700",
  },
});

// Main Styles
function createStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 20,
      paddingBottom: 30,
    },
    center: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      padding: 24,
    },
    header: {
      marginBottom: 20,
    },
    pageTitle: {
      fontSize: 27,
      fontWeight: "800",
      color: colors.heading,
      marginTop: 8,
    },
    pageSubtitle: {
      fontSize: 14,
      color: colors.secondaryText,
      marginTop: 5,
    },
    message: {
      color: colors.secondaryText,
      fontSize: 15,
      marginTop: 12,
      textAlign: "center",
      lineHeight: 22,
    },
    errorTitle: {
      fontSize: 21,
      fontWeight: "800",
      color: colors.danger,
      textAlign: "center",
    },
    backButton: {
      alignSelf: "flex-start",
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 10,
      marginBottom: 12,
    },
    backText: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 14,
    },
    profileCard: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 20,
      padding: 25,
      alignItems: "center",
      marginBottom: 10,
      elevation: 2,
    },
    avatar: {
      width: 85,
      height: 85,
      borderRadius: 45,
      backgroundColor: colors.primary,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 14,
    },
    avatarText: {
      color: "#FFFFFF",
      fontSize: 36,
      fontWeight: "800",
    },
    name: {
      fontSize: 23,
      fontWeight: "800",
      color: colors.heading,
      textAlign: "center",
    },
    username: {
      color: colors.secondaryText,
      fontSize: 15,
      marginTop: 5,
    },
    companyBadge: {
      backgroundColor: colors.background,
      paddingHorizontal: 15,
      paddingVertical: 8,
      borderRadius: 20,
      marginTop: 13,
    },
    companyBadgeText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: "700",
    },
    userId: {
      color: colors.secondaryText,
      fontSize: 12,
      marginTop: 14,
    },
    primaryButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 25,
      paddingVertical: 13,
      borderRadius: 10,
      marginTop: 22,
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontWeight: "800",
    },
    footer: {
      marginTop: 25,
      alignItems: "center",
    },
    footerText: {
      color: colors.secondaryText,
      fontSize: 12,
      textAlign: "center",
    },
  });
}

