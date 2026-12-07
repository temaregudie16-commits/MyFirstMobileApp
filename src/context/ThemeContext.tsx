import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";

const DARK_MODE_KEY = "@my_first_mobile_app_dark_mode";

type ThemeContextType = {
  isDark: boolean;
  isThemeLoading: boolean;
  setDarkMode: (value: boolean) => Promise<void>;
  colors: {
    background: string;
    card: string;
    text: string;
    heading: string;
    secondaryText: string;
    border: string;
    primary: string;
    input: string;
    danger: string;
  };
};

const lightColors = {
  background: "#F8FAFC",
  card: "#FFFFFF",
  text: "#334155",
  heading: "#0F172A",
  secondaryText: "#64748B",
  border: "#E2E8F0",
  primary: "#2563EB",
  input: "#FFFFFF",
  danger: "#DC2626",
};

const darkColors = {
  background: "#0F172A",
  card: "#1E293B",
  text: "#CBD5E1",
  heading: "#F8FAFC",
  secondaryText: "#94A3B8",
  border: "#334155",
  primary: "#3B82F6",
  input: "#334155",
  danger: "#F87171",
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(false);
  const [isThemeLoading, setIsThemeLoading] = useState(true);

  // Load saved theme
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(DARK_MODE_KEY);
        setIsDark(savedTheme === "true");
      } catch (error) {
        console.error("Theme loading error:", error);
      } finally {
        setIsThemeLoading(false);
      }
    };

    loadTheme();
  }, []);

  // Update and save theme
  const setDarkMode = async (value: boolean) => {
    const previousValue = isDark;

    setIsDark(value);

    try {
      await AsyncStorage.setItem(DARK_MODE_KEY, String(value));
    } catch (error) {
      setIsDark(previousValue);
      console.error("Theme saving error:", error);
      throw error;
    }
  };

  const colors = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider
      value={{
        isDark,
        isThemeLoading,
        setDarkMode,
        colors,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
}
