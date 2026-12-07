
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
  StatusBar,
  ActivityIndicator,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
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

export default function StudentDetailsScreen() {
  const { isDark, colors, isThemeLoading } = useTheme();

  const params = useLocalSearchParams<{
    id?: string | string[];
    name?: string | string[];
    department?: string | string[];
  }>();

  const studentId = Array.isArray(params.id) ? params.id[0] : params.id;

  const [student, setStudent] = useState<Student | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);

  const styles = useMemo(() => createStyles(colors), [colors]);

  const loadStudent = useCallback(async () => {
    if (!studentId) {
      setStudent(null);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);

      const saved = await AsyncStorage.getItem(STORAGE_KEY);

      if (!saved) {
        setStudent(null);
        return;
      }

      const parsed: unknown = JSON.parse(saved);

      if (!Array.isArray(parsed)) {
        throw new Error("Invalid student records.");
      }

      const students = parsed.filter(isValidStudent);
      const found = students.find((item) => item.id === studentId);

      setStudent(found ?? null);
    } catch (error) {
      console.error("Student details loading error:", error);
      setStudent(null);

      Alert.alert(
        "Loading Error",
        "Could not load student information. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, [studentId]);

  useFocusEffect(
    useCallback(() => {
      loadStudent();
    }, [loadStudent])
  );

  const goBackToStudents = () => {
    router.replace("/students");
  };

  const deleteStudent = () => {
    if (!student || isDeleting) return;

    Alert.alert(
      "Delete Student",
      `Are you sure you want to permanently delete ${student.name}?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setIsDeleting(true);

              const saved = await AsyncStorage.getItem(STORAGE_KEY);
              const parsed: unknown = saved ? JSON.parse(saved) : [];

              if (!Array.isArray(parsed)) {
                throw new Error("Invalid student records.");
              }

              const students = parsed.filter(isValidStudent);
              const exists = students.some(
                (item) => item.id === student.id
              );

              if (!exists) {
                Alert.alert(
                  "Student Not Found",
                  "This student record may already have been deleted."
                );
                goBackToStudents();
                return;
              }

              const updated = students.filter(
                (item) => item.id !== student.id
              );

              await AsyncStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(updated)
              );

              setStudent(null);

              Alert.alert(
                "Success",
                "Student deleted successfully.",
                [
                  {
                    text: "OK",
                    onPress: goBackToStudents,
                  },
                ]
              );
            } catch (error) {
              console.error("Delete student error:", error);

              Alert.alert(
                "Delete Error",
                "Could not delete this student. Please try again."
              );
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  const openEditScreen = () => {
    if (!student) return;

    router.push({
      pathname: "/edit-student",
      params: {
        id: student.id,
        name: student.name,
        department: student.department,
      },
    });
  };

  if (isThemeLoading || isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>
          Loading student details...
        </Text>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

        <View style={styles.notFound}>
          <Text style={styles.notFoundEmoji}>🔍</Text>
          <Text style={styles.notFoundTitle}>Student Not Found</Text>
          <Text style={styles.notFoundDescription}>
            This student may have been deleted or the record is unavailable.
          </Text>

          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={goBackToStudents}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>
              Back to Students
            </Text>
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
        contentContainerStyle={styles.scrollContent}
      >
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={goBackToStudents}
          accessibilityRole="button"
          accessibilityLabel="Back to students"
        >
          <Text style={styles.backButtonText}>‹  Back to Students</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>STUDENT MANAGEMENT</Text>
          <Text style={styles.heading}>Student Details</Text>
          <Text style={styles.subtitle}>
            View complete student information.
          </Text>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {student.name.charAt(0).toUpperCase()}
            </Text>
          </View>

          <Text style={styles.studentName}>{student.name}</Text>

          <Text style={styles.studentDepartment}>
            {student.department}
          </Text>

          <View style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>Registered Student</Text>
          </View>
        </View>

        <View style={styles.detailsCard}>
          <Text style={styles.sectionTitle}>Personal Information</Text>

          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Text style={styles.detailEmoji}>👤</Text>
            </View>

            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Full Name</Text>
              <Text style={styles.detailValue}>{student.name}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Text style={styles.detailEmoji}>🎓</Text>
            </View>

            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Department</Text>
              <Text style={styles.detailValue}>
                {student.department}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <View style={styles.detailIcon}>
              <Text style={styles.detailEmoji}>🆔</Text>
            </View>

            <View style={styles.detailContent}>
              <Text style={styles.detailLabel}>Student ID</Text>
              <Text style={styles.detailValue}>{student.id}</Text>
            </View>
          </View>
        </View>

        <View style={styles.actionCard}>
          <Text style={styles.sectionTitle}>Student Actions</Text>
          <Text style={styles.actionDescription}>
            Manage this student's record.
          </Text>

          <Pressable
            style={({ pressed }) => [
              styles.editButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={openEditScreen}
            accessibilityRole="button"
            accessibilityLabel="Edit student"
          >
            <Text style={styles.buttonText}>✎  Edit Student</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.deleteButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={deleteStudent}
            disabled={isDeleting}
            accessibilityRole="button"
            accessibilityLabel="Delete student"
          >
            {isDeleting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Delete Student</Text>
            )}
          </Pressable>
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
      fontSize: 28,
      fontWeight: "900",
      marginTop: 6,
    },
    subtitle: {
      color: colors.secondaryText,
      fontSize: 12,
      marginTop: 6,
    },
    profileCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 25,
      alignItems: "center",
      marginBottom: 18,
    },
    avatar: {
      width: 85,
      height: 85,
      borderRadius: 27,
      backgroundColor: colors.primary + "20",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 15,
    },
    avatarText: {
      color: colors.primary,
      fontSize: 35,
      fontWeight: "900",
    },
    studentName: {
      color: colors.heading,
      fontSize: 21,
      fontWeight: "900",
      textAlign: "center",
    },
    studentDepartment: {
      color: colors.secondaryText,
      fontSize: 12,
      marginTop: 7,
      textAlign: "center",
    },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#16A34A20",
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      marginTop: 16,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: "#16A34A",
      marginRight: 7,
    },
    statusText: {
      color: "#16A34A",
      fontSize: 10,
      fontWeight: "800",
    },
    detailsCard: {
      backgroundColor: colors.card,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 17,
      marginBottom: 18,
    },
    sectionTitle: {
      color: colors.heading,
      fontSize: 16,
      fontWeight: "900",
      marginBottom: 15,
    },
    detailRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
    },
    detailIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.input,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    detailEmoji: {
      fontSize: 18,
    },
    detailContent: {
      flex: 1,
    },
    detailLabel: {
      color: colors.secondaryText,
      fontSize: 10,
      fontWeight: "700",
    },
    detailValue: {
      color: colors.heading,
      fontSize: 13,
      fontWeight: "800",
      marginTop: 5,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
    actionCard: {
      backgroundColor: colors.card,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 17,
    },
    actionDescription: {
      color: colors.secondaryText,
      fontSize: 12,
      marginTop: -8,
    },
    editButton: {
      backgroundColor: colors.primary,
      padding: 15,
      borderRadius: 11,
      alignItems: "center",
      marginTop: 18,
    },
    deleteButton: {
      backgroundColor: "#DC2626",
      padding: 15,
      borderRadius: 11,
      alignItems: "center",
      marginTop: 10,
      minHeight: 48,
      justifyContent: "center",
    },
    buttonText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "900",
    },
    buttonPressed: {
      opacity: 0.8,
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
      textAlign: "center",
      marginTop: 8,
      lineHeight: 19,
    },
    primaryButton: {
      backgroundColor: colors.primary,
      padding: 15,
      borderRadius: 11,
      marginTop: 20,
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontWeight: "900",
      fontSize: 12,
    },
  });
