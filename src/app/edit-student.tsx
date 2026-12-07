
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
  Keyboard,
  StatusBar,
  ActivityIndicator,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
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
};

function isValidStudent(value: unknown): value is Student {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;

  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    item.name.trim().length > 0 &&
    typeof item.department === "string" &&
    DEPARTMENTS.includes(item.department)
  );
}

export default function EditStudentScreen() {
  const { isDark, colors, isThemeLoading } = useTheme();

  const params = useLocalSearchParams<{
    id?: string | string[];
  }>();

  const studentId = Array.isArray(params.id)
    ? params.id[0]
    : params.id;

  const [name, setName] = useState("");
  const [department, setDepartment] = useState(DEPARTMENTS[0]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [studentExists, setStudentExists] = useState(false);

  const styles = useMemo(() => createStyles(colors), [colors]);

  const loadStudent = useCallback(async () => {
    try {
      setIsLoading(true);

      if (!studentId) {
        setStudentExists(false);
        Alert.alert(
          "Invalid Student",
          "Student ID is missing.",
          [{ text: "OK", onPress: () => router.replace("/students") }]
        );
        return;
      }

      const saved = await AsyncStorage.getItem(STORAGE_KEY);

      if (!saved) {
        setStudentExists(false);
        Alert.alert(
          "Not Found",
          "No student records are available.",
          [{ text: "OK", onPress: () => router.replace("/students") }]
        );
        return;
      }

      const parsed: unknown = JSON.parse(saved);

      if (!Array.isArray(parsed)) {
        throw new Error("Invalid student records.");
      }

      const students = parsed.filter(isValidStudent);
      const found = students.find((item) => item.id === studentId);

      if (!found) {
        setStudentExists(false);
        Alert.alert(
          "Not Found",
          "This student record could not be found.",
          [{ text: "OK", onPress: () => router.replace("/students") }]
        );
        return;
      }

      setName(found.name);
      setDepartment(found.department);
      setStudentExists(true);
    } catch (error) {
      console.error("Load student error:", error);

      Alert.alert(
        "Loading Error",
        "Could not load student information. Please try again.",
        [{ text: "OK", onPress: () => router.replace("/students") }]
      );
    } finally {
      setIsLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadStudent();
  }, [loadStudent]);

  const saveChanges = async () => {
    Keyboard.dismiss();

    if (isSaving) return;

    const cleanName = name.trim().replace(/\s+/g, " ");

    if (cleanName.length < 3) {
      Alert.alert(
        "Validation Error",
        "Student name must contain at least 3 characters."
      );
      return;
    }

    if (cleanName.length > 60) {
      Alert.alert(
        "Validation Error",
        "Student name cannot exceed 60 characters."
      );
      return;
    }

    if (!studentId) {
      Alert.alert("Error", "Student ID is missing.");
      return;
    }

    try {
      setIsSaving(true);

      const saved = await AsyncStorage.getItem(STORAGE_KEY);

      if (!saved) {
        Alert.alert("Not Found", "Student records are unavailable.");
        router.replace("/students");
        return;
      }

      const parsed: unknown = JSON.parse(saved);

      if (!Array.isArray(parsed)) {
        throw new Error("Invalid student records.");
      }

      const students = parsed.filter(isValidStudent);

      const existingStudent = students.find(
        (item) => item.id === studentId
      );

      if (!existingStudent) {
        Alert.alert(
          "Not Found",
          "This student no longer exists.",
          [{ text: "OK", onPress: () => router.replace("/students") }]
        );
        return;
      }

      const duplicate = students.some(
        (item) =>
          item.id !== studentId &&
          item.name.trim().toLowerCase() === cleanName.toLowerCase()
      );

      if (duplicate) {
        Alert.alert(
          "Duplicate Student",
          "Another student already has this name."
        );
        return;
      }

      const updatedStudents = students.map((item) =>
        item.id === studentId
          ? {
              ...item,
              name: cleanName,
              department,
            }
          : item
      );

      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(updatedStudents)
      );

      Alert.alert(
        "Success",
        "Student updated successfully.",
        [
          {
            text: "OK",
            onPress: () =>
              router.replace({
                pathname: "/student-details",
                params: {
                  id: studentId,
                },
              }),
          },
        ]
      );
    } catch (error) {
      console.error("Save student error:", error);

      Alert.alert(
        "Saving Error",
        "Could not update student information. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const cancelEdit = () => {
    if (isSaving) return;

    Keyboard.dismiss();
    router.back();
  };

  if (isThemeLoading || isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>
          Loading student information...
        </Text>
      </SafeAreaView>
    );
  }

  if (!studentExists) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

        <View style={styles.notFound}>
          <Text style={styles.notFoundEmoji}>🔍</Text>
          <Text style={styles.notFoundTitle}>Student Not Found</Text>
          <Text style={styles.notFoundDescription}>
            The student record is unavailable or may have been deleted.
          </Text>

          <Pressable
            style={styles.saveButton}
            onPress={() => router.replace("/students")}
          >
            <Text style={styles.buttonText}>Back to Students</Text>
          </Pressable>
        </View>

        <AppBottomTabs />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={cancelEdit}
          disabled={isSaving}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backButtonText}>‹  Back</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>STUDENT MANAGEMENT</Text>
          <Text style={styles.heading}>Edit Student</Text>
          <Text style={styles.subtitle}>
            Update the student's information below.
          </Text>
        </View>

        <View style={styles.formCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {name.trim().charAt(0).toUpperCase() || "S"}
            </Text>
          </View>

          <Text style={styles.formTitle}>Student Information</Text>
          <Text style={styles.formSubtitle}>
            Make the necessary changes and save.
          </Text>

          <Text style={styles.label}>Full Name</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter student full name"
            placeholderTextColor={colors.secondaryText}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={60}
            editable={!isSaving}
            returnKeyType="done"
            onSubmitEditing={Keyboard.dismiss}
            accessibilityLabel="Student full name"
          />

          <Text style={styles.label}>Department</Text>

          <View style={styles.departmentContainer}>
            {DEPARTMENTS.map((item) => {
              const active = department === item;

              return (
                <Pressable
                  key={item}
                  disabled={isSaving}
                  onPress={() => setDepartment(item)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.departmentOption,
                    {
                      backgroundColor: active
                        ? isDark
                          ? "#1E3A5F"
                          : "#DBEAFE"
                        : colors.input,
                      borderColor: active
                        ? colors.primary
                        : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.departmentText,
                      {
                        color: active ? colors.primary : colors.text,
                      },
                    ]}
                  >
                    {active ? "✓  " : ""}
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.saveButton,
              isSaving && styles.disabledButton,
              pressed && !isSaving && styles.pressed,
            ]}
            onPress={saveChanges}
            disabled={isSaving}
            accessibilityRole="button"
            accessibilityLabel="Save student changes"
          >
            {isSaving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Save Changes</Text>
            )}
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.cancelButton,
              pressed && styles.pressed,
            ]}
            onPress={cancelEdit}
            disabled={isSaving}
            accessibilityRole="button"
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Important Information</Text>
          <Text style={styles.infoText}>
            Student information is saved locally on this device using
            AsyncStorage. Changes will appear in the student directory
            immediately after saving.
          </Text>
        </View>
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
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
      color: colors.text,
      marginTop: 12,
      fontSize: 13,
    },
    scrollContent: {
      padding: 18,
      paddingBottom: 30,
    },
    backButton: {
      alignSelf: "flex-start",
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 20,
    },
    backButtonText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: "800",
    },
    header: {
      marginBottom: 20,
    },
    eyebrow: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.5,
    },
    heading: {
      color: colors.heading,
      fontSize: 29,
      fontWeight: "900",
      marginTop: 6,
    },
    subtitle: {
      color: colors.secondaryText,
      fontSize: 12,
      marginTop: 6,
    },
    formCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
    },
    avatar: {
      width: 65,
      height: 65,
      borderRadius: 21,
      backgroundColor: colors.primary + "20",
      justifyContent: "center",
      alignItems: "center",
      alignSelf: "center",
      marginBottom: 15,
    },
    avatarText: {
      color: colors.primary,
      fontSize: 27,
      fontWeight: "900",
    },
    formTitle: {
      color: colors.heading,
      fontSize: 18,
      fontWeight: "900",
      textAlign: "center",
    },
    formSubtitle: {
      color: colors.secondaryText,
      fontSize: 11,
      textAlign: "center",
      marginTop: 5,
      marginBottom: 15,
    },
    label: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
      marginTop: 15,
      marginBottom: 8,
    },
    input: {
      height: 49,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      paddingHorizontal: 13,
      backgroundColor: colors.input,
      color: colors.heading,
      fontSize: 13,
    },
    departmentContainer: {
      gap: 9,
      marginTop: 3,
    },
    departmentOption: {
      borderWidth: 1,
      borderRadius: 10,
      padding: 12,
    },
    departmentText: {
      fontSize: 12,
      fontWeight: "700",
    },
    saveButton: {
      backgroundColor: colors.primary,
      borderRadius: 11,
      padding: 15,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 49,
      marginTop: 24,
    },
    disabledButton: {
      opacity: 0.6,
    },
    buttonText: {
      color: "#FFFFFF",
      fontSize: 13,
      fontWeight: "900",
    },
    cancelButton: {
      backgroundColor: colors.border,
      borderRadius: 11,
      padding: 15,
      alignItems: "center",
      marginTop: 10,
    },
    cancelButtonText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "900",
    },
    pressed: {
      opacity: 0.8,
    },
    infoCard: {
      backgroundColor: colors.card,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      marginTop: 17,
    },
    infoTitle: {
      color: colors.heading,
      fontSize: 12,
      fontWeight: "900",
    },
    infoText: {
      color: colors.secondaryText,
      fontSize: 11,
      lineHeight: 18,
      marginTop: 6,
    },
    notFound: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 25,
    },
    notFoundEmoji: {
      fontSize: 45,
      marginBottom: 15,
    },
    notFoundTitle: {
      color: colors.heading,
      fontSize: 21,
      fontWeight: "900",
    },
    notFoundDescription: {
      color: colors.secondaryText,
      fontSize: 12,
      lineHeight: 19,
      textAlign: "center",
      marginTop: 8,
    },
  });
