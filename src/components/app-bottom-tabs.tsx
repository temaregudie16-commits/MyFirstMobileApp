
import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  Platform,
} from "react-native";

import { router, usePathname } from "expo-router";
import { useTheme } from "../context/ThemeContext";

type TabItem = {
  label: string;
  icon: string;
  route: string;
};

const tabs: TabItem[] = [
  { label: "Home", icon: "⌂", route: "/home" },
  { label: "Students", icon: "♙", route: "/students" },
  { label: "Attendance", icon: "✓", route: "/attendance" },
  { label: "Reports", icon: "▤", route: "/attendance-reports" },
  { label: "API Users", icon: "☁", route: "/api-users" },
  { label: "Profile", icon: "◉", route: "/profile" },
  { label: "Settings", icon: "⚙", route: "/settings" },
];

export default function AppBottomTabs() {
  const pathname = usePathname();
  const { isDark, colors, isThemeLoading } = useTheme();

  if (isThemeLoading) {
    return null;
  }

  const handleNavigation = (route: string) => {
    if (pathname !== route) {
      router.replace(route as never);
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
      ]}
    >
      {tabs.map((tab) => {
        const active =
          pathname === tab.route ||
          pathname.startsWith(`${tab.route}/`);

        return (
          <Pressable
            key={tab.route}
            onPress={() => handleNavigation(tab.route)}
            accessibilityRole="tab"
            accessibilityLabel={`${tab.label} tab`}
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.tab,
              active && {
                backgroundColor: isDark
                  ? "#1E3A5F"
                  : "#EFF6FF",
              },
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.tabContent}>
              <Text
                style={[
                  styles.icon,
                  {
                    color: active
                      ? colors.primary
                      : colors.secondaryText,
                  },
                ]}
              >
                {tab.icon}
              </Text>

              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.label,
                  {
                    color: active
                      ? colors.primary
                      : colors.secondaryText,
                    fontWeight: active ? "900" : "600",
                  },
                ]}
              >
                {tab.label}
              </Text>
            </View>

            {active && (
              <View
                style={[
                  styles.indicator,
                  { backgroundColor: colors.primary },
                ]}
              />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: 1,
    paddingTop: 8,
    paddingBottom: Platform.OS === "ios" ? 12 : 8,
    paddingHorizontal: 2,
    elevation: 12,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: -3,
    },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },

  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 1,
    paddingTop: 3,
  },

  tabContent: {
    alignItems: "center",
    justifyContent: "center",
  },

  icon: {
    fontSize: 20,
    lineHeight: 24,
  },

  label: {
    fontSize: 8,
    marginTop: 2,
    textAlign: "center",
  },

  indicator: {
    height: 3,
    width: 18,
    borderRadius: 3,
    marginTop: 3,
  },

  pressed: {
    opacity: 0.7,
  },
});
