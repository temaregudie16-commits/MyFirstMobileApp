
import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  StatusBar,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import AppBottomTabs from "../components/app-bottom-tabs";
import { useTheme } from "../context/ThemeContext";

const STORAGE_KEY = "@my_first_mobile_app_students";

const DEPARTMENTS = [
  "Software Engineering",
  "Computer Science",
  "Information Technology",
  "Electrical Engineering",
  "Civil Engineering",
];

type Student = {
  id: string;
  name: string;
  department: string;
  email?: string;
  phone?: string;
  createdAt?: string;
};

function isStudent(value: unknown): value is Student {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;

  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.department === "string"
  );
}

const normalizeName = (value: string) =>
  value.trim().replace(/\s+/g, " ");

const normalizeEmail = (value: string) =>
  value.trim().toLowerCase();

export default function AddStudentScreen() {
  const { colors, isDark } = useTheme();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [loading, setLoading] = useState(false);

  const styles = useMemo(
    () => createStyles(colors),
    [colors]
  );

  const validateForm = useCallback(() => {
    const cleanName = normalizeName(name);
    const cleanEmail = normalizeEmail(email);
    const cleanPhone = phone.trim();

    if (cleanName.length < 3 || cleanName.length > 60) {
      Alert.alert(
        "Invalid Name",
        "Student name must contain between 3 and 60 characters."
      );
      return false;
    }

    if (
      cleanEmail.length > 0 &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      Alert.alert("Invalid Email", "Enter a valid email address.");
      return false;
    }

    if (
      cleanPhone.length > 0 &&
      !/^[+0-9\s()-]{7,20}$/.test(cleanPhone)
    ) {
      Alert.alert("Invalid Phone", "Enter a valid phone number.");
      return false;
    }

    if (!DEPARTMENTS.includes(department)) {
      Alert.alert("Invalid Department", "Select a valid department.");
      return false;
    }

    return true;
  }, [name, email, phone, department]);

  const handleSave = useCallback(async () => {
    if (loading || !validateForm()) return;

    setLoading(true);

    try {
      const cleanName = normalizeName(name);
      const cleanEmail = normalizeEmail(email);
      const cleanPhone = phone.trim();

      const storedData = await AsyncStorage.getItem(STORAGE_KEY);
      let students: Student[] = [];

      if (storedData) {
        const parsed: unknown = JSON.parse(storedData);

        if (!Array.isArray(parsed)) {
          throw new Error("Invalid student storage format.");
        }

        if (!parsed.every(isStudent)) {
          throw new Error("Student data contains invalid records.");
        }

        students = parsed;
      }

      const duplicateName = students.some(
        (student) =>
          normalizeName(student.name).toLowerCase() ===
          cleanName.toLowerCase()
      );

      if (duplicateName) {
        Alert.alert(
          "Duplicate Student",
          "A student with this name already exists."
        );
        return;
      }

      if (
        cleanEmail &&
        students.some(
          (student) =>
            student.email?.trim().toLowerCase() === cleanEmail
        )
      ) {
        Alert.alert(
          "Duplicate Email",
          "A student with this email already exists."
        );
        return;
      }

      const newStudent: Student = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: cleanName,
        department,
        email: cleanEmail,
        phone: cleanPhone,
        createdAt: new Date().toISOString(),
      };

      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([...students, newStudent])
      );

      Alert.alert(
        "Success",
        "Student added successfully.",
        [
          {
            text: "OK",
            onPress: () => router.replace("/students"),
          },
        ]
      );
    } catch (error) {
      console.error("Add student error:", error);

      Alert.alert(
        "Save Failed",
        "Unable to save student. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [loading, validateForm, name, email, phone, department]);

  const handleReset = () => {
    if (loading) return;

    setName("");
    setEmail("");
    setPhone("");
    setDepartment(DEPARTMENTS[0]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable
              style={styles.backButton}
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={styles.backText}>â€¹</Text>
            </Pressable>

            <View style={styles.headerInfo}>
              <Text style={styles.headerTitle}>Add Student</Text>
              <Text style={styles.subtitle}>
                Register a new student
              </Text>
            </View>
          </View>

          <View style={styles.introCard}>
            <View style={styles.iconCircle}>
              <Text style={styles.studentIcon}>ðŸŽ“</Text>
            </View>

            <View style={styles.introInfo}>
              <Text style={styles.introTitle}>
                Student Information
              </Text>
              <Text style={styles.introDescription}>
                Enter the student's information below.
              </Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>
              Personal Information
            </Text>

            <Text style={styles.label}>
              Full Name <Text style={styles.required}>*</Text>
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Enter full name"
              placeholderTextColor={colors.secondaryText}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              maxLength={60}
              editable={!loading}
              returnKeyType="next"
            />

            <Text style={styles.label}>Email Address</Text>

            <TextInput
              style={styles.input}
              placeholder="student@example.com"
              placeholderTextColor={colors.secondaryText}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={100}
              editable={!loading}
              returnKeyType="next"
            />

            <Text style={styles.label}>Phone Number</Text>

            <TextInput
              style={styles.input}
              placeholder="+251 9XX XXX XXX"
              placeholderTextColor={colors.secondaryText}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={20}
              editable={!loading}
              returnKeyType="done"
            />

            <View style={styles.divider} />

            <Text style={styles.sectionTitle}>
              Academic Information
            </Text>

            <Text style={styles.label}>
              Department <Text style={styles.required}>*</Text>
            </Text>

            <View style={styles.departmentList}>
              {DEPARTMENTS.map((item) => {
                const selected = department === item;

                return (
                  <Pressable
                    key={item}
                    style={[
                      styles.departmentOption,
                      selected && styles.selectedDepartment,
                    ]}
                    onPress={() => setDepartment(item)}
                    disabled={loading}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <View
                      style={[
                        styles.radioOuter,
                        selected && styles.radioOuterSelected,
                      ]}
                    >
                      {selected && (
                        <View style={styles.radioInner} />
                      )}
                    </View>

                    <Text
                      style={[
                        styles.departmentText,
                        selected && styles.selectedDepartmentText,
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.noteCard}>
              <Text style={styles.noteIcon}>â„¹ï¸</Text>
              <Text style={styles.noteText}>
                Fields marked with * are required. Email and phone
                number are optional.
              </Text>
            </View>

            <Pressable
              style={[
                styles.saveButton,
                loading && styles.disabledButton,
              ]}
              onPress={handleSave}
              disabled={loading}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>
                  +  Save Student
                </Text>
              )}
            </Pressable>

            <Pressable
              style={styles.resetButton}
              onPress={handleReset}
              disabled={loading}
              accessibilityRole="button"
            >
              <Text style={styles.resetButtonText}>
                Clear Form
              </Text>
            </Pressable>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Student Management System
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    flex: {
      flex: 1,
    },
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      padding: 20,
      paddingBottom: 35,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 24,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    backText: {
      fontSize: 32,
      color: colors.text,
      lineHeight: 36,
      marginTop: -4,
    },
    headerInfo: {
      flex: 1,
    },
    headerTitle: {
      fontSize: 25,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 13,
      color: colors.secondaryText,
      marginTop: 4,
    },
    introCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 18,
      backgroundColor: colors.card,
      borderRadius: 18,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    iconCircle: {
      width: 55,
      height: 55,
      borderRadius: 17,
      backgroundColor: colors.primary + "18",
      alignItems: "center",
      justifyContent: "center",
    },
    studentIcon: {
      fontSize: 27,
    },
    introInfo: {
      flex: 1,
      marginLeft: 14,
    },
    introTitle: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.text,
    },
    introDescription: {
      fontSize: 12,
      color: colors.secondaryText,
      marginTop: 5,
    },
    formCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.text,
      marginBottom: 18,
    },
    label: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 8,
      marginTop: 15,
    },
    required: {
      color: "#EF4444",
    },
    input: {
      height: 52,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      fontSize: 14,
      color: colors.text,
      backgroundColor: colors.background,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 25,
    },
    departmentList: {
      gap: 10,
    },
    departmentOption: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    selectedDepartment: {
      borderColor: colors.primary,
      backgroundColor: colors.primary + "12",
    },
    radioOuter: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: colors.secondaryText,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    radioOuterSelected: {
      borderColor: colors.primary,
    },
    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
    },
    departmentText: {
      flex: 1,
      fontSize: 13,
      color: colors.text,
      fontWeight: "500",
    },
    selectedDepartmentText: {
      color: colors.primary,
      fontWeight: "800",
    },
    noteCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.background,
      padding: 13,
      borderRadius: 12,
      marginTop: 22,
      borderWidth: 1,
      borderColor: colors.border,
    },
    noteIcon: {
      fontSize: 17,
      marginRight: 10,
    },
    noteText: {
      flex: 1,
      fontSize: 11,
      lineHeight: 17,
      color: colors.secondaryText,
    },
    saveButton: {
      height: 54,
      borderRadius: 14,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 25,
    },
    disabledButton: {
      opacity: 0.6,
    },
    saveButtonText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "800",
    },
    resetButton: {
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 8,
    },
    resetButtonText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.secondaryText,
    },
    footer: {
      alignItems: "center",
      marginTop: 22,
    },
    footerText: {
      fontSize: 11,
      color: colors.secondaryText,
    },
  });
}

