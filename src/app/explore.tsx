
import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  StatusBar,
  Linking,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";

import { useTheme } from "../context/ThemeContext";
import AppBottomTabs from "../components/app-bottom-tabs";

type Resource = {
  id: string;
  title: string;
  description: string;
  url: string;
  icon: string;
  category: string;
};

type Feature = {
  id: string;
  title: string;
  description: string;
  icon: string;
  details: string;
};

const RESOURCES: Resource[] = [
  {
    id: "react-native",
    title: "React Native",
    description:
      "Learn how to build cross-platform mobile applications using React Native.",
    url: "https://reactnative.dev/docs/getting-started",
    icon: "⚛️",
    category: "Mobile Development",
  },
  {
    id: "expo",
    title: "Expo Documentation",
    description:
      "Explore Expo tools, APIs, and application development.",
    url: "https://docs.expo.dev/",
    icon: "🚀",
    category: "Development Tools",
  },
  {
    id: "typescript",
    title: "TypeScript",
    description:
      "Learn type-safe JavaScript for professional applications.",
    url: "https://www.typescriptlang.org/docs/",
    icon: "📘",
    category: "Programming",
  },
  {
    id: "react",
    title: "React Documentation",
    description:
      "Understand components, hooks, state, and props.",
    url: "https://react.dev/learn",
    icon: "⚛️",
    category: "Frontend Development",
  },
  {
    id: "expo-router",
    title: "Expo Router",
    description:
      "Learn file-based navigation for your mobile application.",
    url: "https://docs.expo.dev/router/introduction/",
    icon: "🧭",
    category: "Navigation",
  },
];

const FEATURES: Feature[] = [
  {
    id: "students",
    title: "Student Management",
    description: "Manage student records in one place.",
    icon: "🎓",
    details:
      "Add new students, edit existing information, delete records, search students, and filter students by department.",
  },
  {
    id: "api",
    title: "API User Management",
    description: "Explore users from an external REST API.",
    icon: "🌐",
    details:
      "Fetch API users, view user details, search records, filter by company, and practice API operations.",
  },
  {
    id: "profile",
    title: "Personal Profile",
    description: "Manage your personal account information.",
    icon: "👤",
    details:
      "Update your display name, choose a profile photo, view account information, and manage your session.",
  },
  {
    id: "theme",
    title: "Dark & Light Mode",
    description: "Customize the application appearance.",
    icon: "🎨",
    details:
      "Switch between light and dark themes. Your selected theme is saved locally on your device.",
  },
  {
    id: "storage",
    title: "Local Data Storage",
    description: "Save application data on your device.",
    icon: "💾",
    details:
      "The application uses AsyncStorage to store demo student records, profile information, and preferences.",
  },
];

export default function ExploreScreen() {
  const { isDark, colors, isThemeLoading } = useTheme();

  const [expandedFeature, setExpandedFeature] =
    useState<string | null>(null);

  const [showAllResources, setShowAllResources] =
    useState(false);

  const styles = createStyles(colors, isDark);

  const openResource = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);

      if (!supported) {
        Alert.alert(
          "Unable to Open Link",
          "This link cannot be opened on your device."
        );
        return;
      }

      await Linking.openURL(url);
    } catch (error) {
      console.error("Resource opening error:", error);

      Alert.alert(
        "Error",
        "Something went wrong while opening the documentation."
      );
    }
  };

  const navigateTo = (path: string) => {
    router.push(path as never);
  };

  const toggleFeature = (id: string) => {
    setExpandedFeature((current) =>
      current === id ? null : id
    );
  };

  const visibleResources = showAllResources
    ? RESOURCES
    : RESOURCES.slice(0, 3);

  if (isThemeLoading) {
    return (
      <SafeAreaView
        style={[
          styles.loadingContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
        />

        <Text style={styles.loadingText}>
          Loading Explore...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "left", "right"]}
    >
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerSubtitle}>
              DISCOVER AND LEARN
            </Text>

            <Text style={styles.headerTitle}>
              Explore
            </Text>

            <Text style={styles.headerDescription}>
              Discover features, tools, and learning resources.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Text style={styles.headerIconText}>🧭</Text>
          </View>
        </View>

        {/* Welcome Card */}
        <View style={styles.welcomeCard}>
          <View style={styles.welcomeContent}>
            <Text style={styles.welcomeLabel}>
              YOUR LEARNING SPACE
            </Text>

            <Text style={styles.welcomeTitle}>
              Keep learning.{"\n"}Keep building.
            </Text>

            <Text style={styles.welcomeDescription}>
              Explore your application and improve your mobile
              development skills step by step.
            </Text>

            <Pressable
              style={({ pressed }) => [
                styles.welcomeButton,
                pressed && styles.pressed,
              ]}
              onPress={() =>
                openResource("https://docs.expo.dev/")
              }
            >
              <Text style={styles.welcomeButtonText}>
                Start Learning →
              </Text>
            </Pressable>
          </View>

          <Text style={styles.welcomeEmoji}>📱</Text>
        </View>

        {/* Quick Access */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>
                Quick Access
              </Text>

              <Text style={styles.sectionSubtitle}>
                Navigate to important sections
              </Text>
            </View>
          </View>

          <View style={styles.quickGrid}>
            <Pressable
              style={({ pressed }) => [
                styles.quickCard,
                pressed && styles.pressed,
              ]}
              onPress={() => navigateTo("/students")}
            >
              <View style={styles.quickIcon}>
                <Text style={styles.quickEmoji}>🎓</Text>
              </View>

              <Text style={styles.quickTitle}>
                Students
              </Text>

              <Text style={styles.quickDescription}>
                Manage records
              </Text>

              <Text style={styles.quickArrow}>↗</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.quickCard,
                pressed && styles.pressed,
              ]}
              onPress={() => navigateTo("/api-users")}
            >
              <View style={styles.quickIcon}>
                <Text style={styles.quickEmoji}>🌐</Text>
              </View>

              <Text style={styles.quickTitle}>
                API Users
              </Text>

              <Text style={styles.quickDescription}>
                Explore API data
              </Text>

              <Text style={styles.quickArrow}>↗</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.quickCard,
                pressed && styles.pressed,
              ]}
              onPress={() => navigateTo("/profile")}
            >
              <View style={styles.quickIcon}>
                <Text style={styles.quickEmoji}>👤</Text>
              </View>

              <Text style={styles.quickTitle}>
                Profile
              </Text>

              <Text style={styles.quickDescription}>
                Your account
              </Text>

              <Text style={styles.quickArrow}>↗</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.quickCard,
                pressed && styles.pressed,
              ]}
              onPress={() => navigateTo("/settings")}
            >
              <View style={styles.quickIcon}>
                <Text style={styles.quickEmoji}>⚙️</Text>
              </View>

              <Text style={styles.quickTitle}>
                Settings
              </Text>

              <Text style={styles.quickDescription}>
                Preferences
              </Text>

              <Text style={styles.quickArrow}>↗</Text>
            </Pressable>
          </View>
        </View>

        {/* App Features */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>
                App Features
              </Text>

              <Text style={styles.sectionSubtitle}>
                Learn what you can do with this app
              </Text>
            </View>

            <View style={styles.countBadge}>
              <Text style={styles.countText}>
                {FEATURES.length} Features
              </Text>
            </View>
          </View>

          <View style={styles.featureList}>
            {FEATURES.map((feature) => {
              const expanded =
                expandedFeature === feature.id;

              return (
                <Pressable
                  key={feature.id}
                  style={({ pressed }) => [
                    styles.featureCard,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => toggleFeature(feature.id)}
                >
                  <View style={styles.featureTop}>
                    <View style={styles.featureIcon}>
                      <Text style={styles.featureEmoji}>
                        {feature.icon}
                      </Text>
                    </View>

                    <View style={styles.featureInfo}>
                      <Text style={styles.featureTitle}>
                        {feature.title}
                      </Text>

                      <Text style={styles.featureDescription}>
                        {feature.description}
                      </Text>
                    </View>

                    <Text style={styles.expandIcon}>
                      {expanded ? "−" : "+"}
                    </Text>
                  </View>

                  {expanded && (
                    <View style={styles.featureDetails}>
                      <View style={styles.featureDivider} />

                      <Text style={styles.featureDetailsText}>
                        {feature.details}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Learning Resources */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>
                Learning Resources
              </Text>

              <Text style={styles.sectionSubtitle}>
                Useful documentation for developers
              </Text>
            </View>
          </View>

          <View style={styles.resourceList}>
            {visibleResources.map((resource) => (
              <Pressable
                key={resource.id}
                style={({ pressed }) => [
                  styles.resourceCard,
                  pressed && styles.pressed,
                ]}
                onPress={() => openResource(resource.url)}
              >
                <View style={styles.resourceIcon}>
                  <Text style={styles.resourceEmoji}>
                    {resource.icon}
                  </Text>
                </View>

                <View style={styles.resourceInfo}>
                  <Text style={styles.resourceCategory}>
                    {resource.category}
                  </Text>

                  <Text style={styles.resourceTitle}>
                    {resource.title}
                  </Text>

                  <Text style={styles.resourceDescription}>
                    {resource.description}
                  </Text>
                </View>

                <Text style={styles.resourceArrow}>↗</Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.viewAllButton,
              pressed && styles.pressed,
            ]}
            onPress={() =>
              setShowAllResources((current) => !current)
            }
          >
            <Text style={styles.viewAllText}>
              {showAllResources
                ? "Show Less"
                : "View All Resources"}
            </Text>

            <Text style={styles.viewAllArrow}>
              {showAllResources ? "↑" : "→"}
            </Text>
          </Pressable>
        </View>

        {/* App Information */}
        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <Text style={styles.infoEmoji}>💡</Text>
          </View>

          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>
              Keep Exploring!
            </Text>

            <Text style={styles.infoDescription}>
              Practice what you learn, explore the application
              features, and continue improving your development
              skills.
            </Text>
          </View>
        </View>

        {/* Footer */}
        <Text style={styles.footerText}>
          My First Mobile App · Explore & Learn
        </Text>
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

function createStyles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollView: {
      flex: 1,
    },
    contentContainer: {
      paddingHorizontal: 18,
      paddingTop: 18,
      paddingBottom: 25,
      maxWidth: 850,
      width: "100%",
      alignSelf: "center",
    },
    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    loadingText: {
      color: colors.secondaryText,
      fontSize: 15,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 22,
    },
    headerTextContainer: {
      flex: 1,
      paddingRight: 10,
    },
    headerSubtitle: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 1.5,
      marginBottom: 6,
    },
    headerTitle: {
      color: colors.heading,
      fontSize: 30,
      fontWeight: "800",
    },
    headerDescription: {
      color: colors.secondaryText,
      fontSize: 13,
      marginTop: 5,
    },
    headerIcon: {
      width: 55,
      height: 55,
      borderRadius: 18,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    headerIconText: {
      fontSize: 27,
    },
    welcomeCard: {
      backgroundColor: colors.primary,
      borderRadius: 22,
      padding: 21,
      minHeight: 205,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      overflow: "hidden",
      marginBottom: 28,
    },
    welcomeContent: {
      flex: 1,
      paddingRight: 5,
    },
    welcomeLabel: {
      color: "#E0EAFF",
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.3,
      marginBottom: 10,
    },
    welcomeTitle: {
      color: "#FFFFFF",
      fontSize: 25,
      fontWeight: "800",
      lineHeight: 31,
    },
    welcomeDescription: {
      color: "#E9F0FF",
      fontSize: 12,
      lineHeight: 19,
      marginTop: 9,
      maxWidth: 290,
    },
    welcomeButton: {
      alignSelf: "flex-start",
      backgroundColor: "#FFFFFF",
      paddingHorizontal: 15,
      paddingVertical: 10,
      borderRadius: 10,
      marginTop: 16,
    },
    welcomeButtonText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: "800",
    },
    welcomeEmoji: {
      fontSize: 49,
      marginLeft: 5,
    },
    section: {
      marginBottom: 29,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 15,
    },
    sectionTitle: {
      color: colors.heading,
      fontSize: 19,
      fontWeight: "800",
    },
    sectionSubtitle: {
      color: colors.secondaryText,
      fontSize: 12,
      marginTop: 4,
    },
    countBadge: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    countText: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: "800",
    },
    quickGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    quickCard: {
      width: "48%",
      flexGrow: 1,
      minHeight: 135,
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
    },
    quickIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: isDark ? "#263957" : "#EAF1FF",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 10,
    },
    quickEmoji: {
      fontSize: 19,
    },
    quickTitle: {
      color: colors.heading,
      fontSize: 14,
      fontWeight: "800",
    },
    quickDescription: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 4,
    },
    quickArrow: {
      color: colors.primary,
      fontSize: 17,
      fontWeight: "800",
      position: "absolute",
      right: 14,
      top: 14,
    },
    featureList: {
      gap: 10,
    },
    featureCard: {
      backgroundColor: colors.card,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
    },
    featureTop: {
      flexDirection: "row",
      alignItems: "center",
    },
    featureIcon: {
      width: 43,
      height: 43,
      borderRadius: 13,
      backgroundColor: isDark ? "#263957" : "#EEF3FF",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    featureEmoji: {
      fontSize: 21,
    },
    featureInfo: {
      flex: 1,
    },
    featureTitle: {
      color: colors.heading,
      fontSize: 14,
      fontWeight: "800",
    },
    featureDescription: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 4,
      lineHeight: 16,
    },
    expandIcon: {
      color: colors.primary,
      fontSize: 24,
      fontWeight: "600",
      paddingHorizontal: 5,
    },
    featureDetails: {
      paddingTop: 12,
    },
    featureDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginBottom: 11,
    },
    featureDetailsText: {
      color: colors.secondaryText,
      fontSize: 12,
      lineHeight: 19,
    },
    resourceList: {
      gap: 11,
    },
    resourceCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
    },
    resourceIcon: {
      width: 45,
      height: 45,
      borderRadius: 13,
      backgroundColor: isDark ? "#263957" : "#EEF3FF",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    resourceEmoji: {
      fontSize: 22,
    },
    resourceInfo: {
      flex: 1,
    },
    resourceCategory: {
      color: colors.primary,
      fontSize: 9,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    resourceTitle: {
      color: colors.heading,
      fontSize: 14,
      fontWeight: "800",
    },
    resourceDescription: {
      color: colors.secondaryText,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 4,
    },
    resourceArrow: {
      color: colors.primary,
      fontSize: 19,
      fontWeight: "800",
      marginLeft: 7,
    },
    viewAllButton: {
      marginTop: 13,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    viewAllText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: "800",
    },
    viewAllArrow: {
      color: colors.primary,
      fontSize: 16,
      fontWeight: "800",
    },
    infoCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: isDark ? "#202E43" : "#EDF4FF",
      borderRadius: 16,
      padding: 16,
      marginBottom: 22,
    },
    infoIcon: {
      width: 43,
      height: 43,
      borderRadius: 13,
      backgroundColor: isDark ? "#344765" : "#DCE9FF",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    infoEmoji: {
      fontSize: 21,
    },
    infoContent: {
      flex: 1,
    },
    infoTitle: {
      color: colors.heading,
      fontSize: 14,
      fontWeight: "800",
      marginBottom: 5,
    },
    infoDescription: {
      color: colors.secondaryText,
      fontSize: 11,
      lineHeight: 17,
    },
    footerText: {
      color: colors.secondaryText,
      fontSize: 11,
      textAlign: "center",
      marginBottom: 8,
    },
    pressed: {
      opacity: 0.72,
    },
  });
}
