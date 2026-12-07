
import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  RefreshControl,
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
};

type SortOption = "name" | "id";

const INITIAL_STUDENTS: Student[] = [
  { id: "1", name: "Temare Gudie", department: "Software Engineering" },
  { id: "2", name: "Abebe Kebede", department: "Computer Science" },
  { id: "3", name: "Hana Alemu", department: "Information Technology" },
];

function isValidStudent(value: unknown): value is Student {
  if (!value || typeof value !== "object") return false;

  const student = value as Record<string, unknown>;

  return (
    typeof student.id === "string" &&
    typeof student.name === "string" &&
    student.name.trim().length > 0 &&
    typeof student.department === "string" &&
    DEPARTMENTS.includes(student.department)
  );
}

export default function StudentsScreen() {
  const { isDark, colors, isThemeLoading } = useTheme();

  const [students, setStudents] = useState<Student[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [name, setName] = useState("");
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("All");
  const [sortBy, setSortBy] = useState<SortOption>("name");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDepartment, setEditDepartment] = useState(DEPARTMENTS[0]);

  const styles = useMemo(() => createStyles(colors), [colors]);

  // LOAD STUDENTS
  const loadStudents = useCallback(async (showError = true) => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);

      if (saved === null) {
        setStudents(INITIAL_STUDENTS);

        await AsyncStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(INITIAL_STUDENTS)
        );

        return;
      }

      const parsed: unknown = JSON.parse(saved);

      if (!Array.isArray(parsed)) {
        throw new Error("Invalid student data format.");
      }

      const validStudents = parsed.filter(isValidStudent);
      setStudents(validStudents);
    } catch (error) {
      console.error("Loading students error:", error);

      if (showError) {
        Alert.alert(
          "Loading Error",
          "Could not load student records. Please try again."
        );
      }

      setStudents(INITIAL_STUDENTS);
    } finally {
      setIsLoaded(true);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // SAVE STUDENTS
  const saveStudents = async (updatedStudents: Student[]) => {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(updatedStudents)
      );

      return true;
    } catch (error) {
      console.error("Saving students error:", error);

      Alert.alert(
        "Saving Error",
        "Could not save student records. Please try again."
      );

      return false;
    }
  };

  // REFRESH STUDENTS
  const refreshStudents = async () => {
    setIsRefreshing(true);
    await loadStudents();
  };

  // ADD STUDENT
  const addStudent = async () => {
    Keyboard.dismiss();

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

    const duplicate = students.some(
      (student) => student.name.toLowerCase() === cleanName.toLowerCase()
    );

    if (duplicate) {
      Alert.alert("Duplicate Student", "This student already exists.");
      return;
    }

    const newStudent: Student = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: cleanName,
      department,
    };

    const updatedStudents = [...students, newStudent];
    const saved = await saveStudents(updatedStudents);

    if (!saved) return;

    setStudents(updatedStudents);
    setName("");
    setDepartment(DEPARTMENTS[0]);

    Alert.alert("Success", "Student added successfully.");
  };

  // START EDIT
  const startEdit = (student: Student) => {
    Keyboard.dismiss();
    setEditingId(student.id);
    setEditName(student.name);
    setEditDepartment(student.department);
  };

  // CANCEL EDIT
  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditDepartment(DEPARTMENTS[0]);
    Keyboard.dismiss();
  };

  // SAVE EDIT
  const saveEdit = async (studentId: string) => {
    Keyboard.dismiss();

    const cleanName = editName.trim().replace(/\s+/g, " ");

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

    const duplicate = students.some(
      (student) =>
        student.id !== studentId &&
        student.name.toLowerCase() === cleanName.toLowerCase()
    );

    if (duplicate) {
      Alert.alert("Duplicate Student", "Another student has this name.");
      return;
    }

    const updatedStudents = students.map((student) =>
      student.id === studentId
        ? {
            ...student,
            name: cleanName,
            department: editDepartment,
          }
        : student
    );

    const saved = await saveStudents(updatedStudents);

    if (!saved) return;

    setStudents(updatedStudents);
    cancelEdit();

    Alert.alert("Success", "Student updated successfully.");
  };

  // DELETE STUDENT
  const deleteStudent = (studentId: string, studentName: string) => {
    Alert.alert(
      "Delete Student",
      `Are you sure you want to delete ${studentName}?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const updatedStudents = students.filter(
              (student) => student.id !== studentId
            );

            const saved = await saveStudents(updatedStudents);

            if (!saved) return;

            setStudents(updatedStudents);

            if (editingId === studentId) {
              cancelEdit();
            }
          },
        },
      ]
    );
  };

  // OPEN STUDENT DETAILS
  const openDetails = (student: Student) => {
    router.push({
      pathname: "/student-details",
      params: {
        id: student.id,
        name: student.name,
        department: student.department,
      },
    });
  };

  // SEARCH, FILTER AND SORT
  const filteredStudents = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    const filtered = students.filter((student) => {
      const matchesSearch =
        student.name.toLowerCase().includes(searchText) ||
        student.id.toLowerCase().includes(searchText) ||
        student.department.toLowerCase().includes(searchText);

      const matchesDepartment =
        selectedFilter === "All" ||
        student.department === selectedFilter;

      return matchesSearch && matchesDepartment;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }

      return a.id.localeCompare(b.id, undefined, {
        numeric: true,
        sensitivity: "base",
      });
    });
  }, [students, search, selectedFilter, sortBy]);

  // DEPARTMENT OPTIONS
  const renderDepartmentOptions = (
    selected: string,
    onSelect: (value: string) => void
  ) => (
    <View style={styles.departmentOptions}>
      {DEPARTMENTS.map((item) => {
        const active = selected === item;

        return (
          <Pressable
            key={item}
            style={[
              styles.departmentOption,
              {
                backgroundColor: active
                  ? isDark
                    ? "#1E3A5F"
                    : "#DBEAFE"
                  : colors.input,
                borderColor: active ? colors.primary : colors.border,
              },
            ]}
            onPress={() => onSelect(item)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Select ${item}`}
          >
            <Text
              style={{
                color: active ? colors.primary : colors.text,
                fontSize: 11,
                fontWeight: "700",
              }}
            >
              {item}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  // LOADING SCREEN
  if (isThemeLoading || !isLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ color: colors.text, marginTop: 12 }}>
          Loading students...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refreshStudents}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* HEADER */}
        <View style={styles.headerRow}>
          <View style={styles.headerContent}>
            <Text style={styles.eyebrow}>STUDENT MANAGEMENT</Text>
            <Text style={styles.heading}>Students</Text>
            <Text style={styles.subtitle}>
              Manage your student records easily.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Text style={styles.headerIconText}>ST</Text>
          </View>
        </View>

        {/* TOTAL STUDENTS */}
        <View style={styles.statsCard}>
          <View>
            <Text style={styles.statsLabel}>TOTAL STUDENTS</Text>
            <Text style={styles.statsNumber}>{students.length}</Text>
            <Text style={styles.statsDescription}>
              Registered students
            </Text>
          </View>

          <View style={styles.statsCircle}>
            <Text style={styles.statsEmoji}>🎓</Text>
          </View>
        </View>

        {/* ADD STUDENT FORM */}
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Add New Student</Text>

          <Text style={styles.sectionSubtitle}>
            Enter student information below.
          </Text>

          <Text style={styles.inputLabel}>Full Name</Text>

          <TextInput
            style={styles.input}
            placeholder="Enter student full name"
            placeholderTextColor={colors.secondaryText}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={Keyboard.dismiss}
            accessibilityLabel="Student full name"
          />

          <Text style={styles.inputLabel}>Department</Text>

          {renderDepartmentOptions(department, setDepartment)}

          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={addStudent}
            accessibilityRole="button"
            accessibilityLabel="Add student"
          >
            <Text style={styles.primaryButtonText}>+  Add Student</Text>
          </Pressable>
        </View>

        {/* STUDENT DIRECTORY */}
        <View style={styles.listHeader}>
          <View style={styles.listHeaderContent}>
            <Text style={styles.sectionTitle}>Student Directory</Text>
            <Text style={styles.sectionSubtitle}>
              {filteredStudents.length} students found
            </Text>
          </View>

          <View style={styles.totalBadge}>
            <Text style={styles.totalBadgeText}>
              {students.length} Total
            </Text>
          </View>
        </View>

        {/* SEARCH */}
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, student ID or department..."
          placeholderTextColor={colors.secondaryText}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel="Search students"
        />

        {/* DEPARTMENT FILTERS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContainer}
        >
          {["All", ...DEPARTMENTS].map((item) => {
            const active = selectedFilter === item;

            return (
              <Pressable
                key={item}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active
                      ? colors.primary
                      : colors.card,
                    borderColor: active
                      ? colors.primary
                      : colors.border,
                  },
                ]}
                onPress={() => setSelectedFilter(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={{
                    color: active ? "#FFFFFF" : colors.text,
                    fontSize: 11,
                    fontWeight: "800",
                  }}
                >
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* SORT OPTIONS */}
        <View style={styles.sortContainer}>
          <Text style={styles.sortLabel}>SORT BY:</Text>

          <Pressable
            style={[
              styles.sortButton,
              {
                backgroundColor:
                  sortBy === "name" ? colors.primary : colors.card,
                borderColor:
                  sortBy === "name" ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setSortBy("name")}
            accessibilityRole="button"
            accessibilityState={{ selected: sortBy === "name" }}
          >
            <Text
              style={{
                color: sortBy === "name" ? "#FFFFFF" : colors.text,
                fontWeight: "800",
                fontSize: 11,
              }}
            >
              Name A–Z
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.sortButton,
              {
                backgroundColor:
                  sortBy === "id" ? colors.primary : colors.card,
                borderColor:
                  sortBy === "id" ? colors.primary : colors.border,
              },
            ]}
            onPress={() => setSortBy("id")}
            accessibilityRole="button"
            accessibilityState={{ selected: sortBy === "id" }}
          >
            <Text
              style={{
                color: sortBy === "id" ? "#FFFFFF" : colors.text,
                fontWeight: "800",
                fontSize: 11,
              }}
            >
              Student ID
            </Text>
          </Pressable>
        </View>

        {/* STUDENT LIST */}
        {filteredStudents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🔍</Text>
            <Text style={styles.emptyTitle}>No Students Found</Text>
            <Text style={styles.emptyDescription}>
              Try another search or add a new student.
            </Text>

            {(search.length > 0 || selectedFilter !== "All") && (
              <Pressable
                style={styles.clearFiltersButton}
                onPress={() => {
                  setSearch("");
                  setSelectedFilter("All");
                }}
              >
                <Text style={styles.clearFiltersText}>
                  Clear Search and Filters
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          filteredStudents.map((student, index) => (
            <View key={student.id} style={styles.studentCard}>
              {editingId === student.id ? (
                <View>
                  <Text style={styles.sectionTitle}>Edit Student</Text>

                  <Text style={styles.inputLabel}>Full Name</Text>

                  <TextInput
                    style={styles.input}
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Student name"
                    placeholderTextColor={colors.secondaryText}
                    autoCapitalize="words"
                    autoCorrect={false}
                    maxLength={60}
                    returnKeyType="done"
                  />

                  <Text style={styles.inputLabel}>Department</Text>

                  {renderDepartmentOptions(
                    editDepartment,
                    setEditDepartment
                  )}

                  <View style={styles.actionRow}>
                    <Pressable
                      style={styles.saveButton}
                      onPress={() => saveEdit(student.id)}
                      accessibilityRole="button"
                      accessibilityLabel="Save student changes"
                    >
                      <Text style={styles.actionText}>Save Changes</Text>
                    </Pressable>

                    <Pressable
                      style={styles.cancelButton}
                      onPress={cancelEdit}
                      accessibilityRole="button"
                    >
                      <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <>
                  <Pressable
                    style={styles.studentMain}
                    onPress={() => openDetails(student)}
                    accessibilityRole="button"
                    accessibilityLabel={`View details for ${student.name}`}
                  >
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {student.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.studentInfo}>
                      <Text style={styles.studentNumber}>
                        STUDENT #{index + 1}
                      </Text>

                      <Text style={styles.studentName}>
                        {student.name}
                      </Text>

                      <Text style={styles.studentDepartment}>
                        {student.department}
                      </Text>

                      <Text style={styles.detailsHint}>
                        Tap to view details  ›
                      </Text>
                    </View>

                    <Text style={styles.arrow}>›</Text>
                  </Pressable>

                  <View style={styles.actionRow}>
                    <Pressable
                      style={styles.editButton}
                      onPress={() => startEdit(student)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${student.name}`}
                    >
                      <Text style={styles.actionText}>✎  Edit</Text>
                    </Pressable>

                    <Pressable
                      style={styles.deleteButton}
                      onPress={() =>
                        deleteStudent(student.id, student.name)
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${student.name}`}
                    >
                      <Text style={styles.actionText}>Delete</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          ))
        )}
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

// STYLES
const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingContainer: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: "center",
      alignItems: "center",
    },
    scrollContent: {
      padding: 18,
      paddingBottom: 30,
    },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 8,
      marginBottom: 20,
    },
    headerContent: {
      flex: 1,
    },
    eyebrow: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.5,
    },
    heading: {
      color: colors.heading,
      fontSize: 30,
      fontWeight: "900",
      marginTop: 5,
    },
    subtitle: {
      color: colors.secondaryText,
      fontSize: 12,
      marginTop: 5,
    },
    headerIcon: {
      width: 52,
      height: 52,
      borderRadius: 17,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 12,
    },
    headerIconText: {
      color: colors.primary,
      fontSize: 16,
      fontWeight: "900",
    },
    statsCard: {
      backgroundColor: colors.primary,
      borderRadius: 20,
      padding: 21,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 20,
    },
    statsLabel: {
      color: "#DBEAFE",
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1,
    },
    statsNumber: {
      color: "#FFFFFF",
      fontSize: 38,
      fontWeight: "900",
      marginTop: 5,
    },
    statsDescription: {
      color: "#DBEAFE",
      fontSize: 12,
      marginTop: 3,
    },
    statsCircle: {
      width: 65,
      height: 65,
      borderRadius: 33,
      backgroundColor: "rgba(255,255,255,0.18)",
      alignItems: "center",
      justifyContent: "center",
    },
    statsEmoji: {
      fontSize: 30,
    },
    formCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      padding: 17,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 25,
    },
    sectionTitle: {
      color: colors.heading,
      fontSize: 17,
      fontWeight: "900",
    },
    sectionSubtitle: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 5,
    },
    inputLabel: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
      marginTop: 16,
      marginBottom: 7,
    },
    input: {
      height: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      paddingHorizontal: 13,
      color: colors.heading,
      backgroundColor: colors.input,
      fontSize: 13,
    },
    departmentOptions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 4,
    },
    departmentOption: {
      borderWidth: 1,
      borderRadius: 9,
      paddingVertical: 9,
      paddingHorizontal: 11,
    },
    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 11,
      padding: 15,
      alignItems: "center",
      marginTop: 19,
    },
    buttonPressed: {
      opacity: 0.8,
      transform: [{ scale: 0.99 }],
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontWeight: "900",
      fontSize: 13,
    },
    listHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 14,
    },
    listHeaderContent: {
      flex: 1,
    },
    totalBadge: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 20,
      marginLeft: 8,
    },
    totalBadgeText: {
      color: colors.primary,
      fontWeight: "900",
      fontSize: 10,
    },
    searchInput: {
      height: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      backgroundColor: colors.input,
      color: colors.heading,
      fontSize: 12,
    },
    filterContainer: {
      gap: 8,
      paddingVertical: 14,
    },
    filterChip: {
      borderWidth: 1,
      borderRadius: 20,
      paddingHorizontal: 13,
      paddingVertical: 9,
    },
    sortContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 14,
    },
    sortLabel: {
      color: colors.secondaryText,
      fontSize: 10,
      fontWeight: "900",
    },
    sortButton: {
      borderWidth: 1,
      borderRadius: 9,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    emptyCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 28,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyEmoji: {
      fontSize: 30,
      marginBottom: 10,
    },
    emptyTitle: {
      color: colors.heading,
      fontSize: 16,
      fontWeight: "900",
    },
    emptyDescription: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 7,
      textAlign: "center",
    },
    clearFiltersButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 15,
      paddingVertical: 10,
      borderRadius: 9,
      marginTop: 15,
    },
    clearFiltersText: {
      color: "#FFFFFF",
      fontSize: 11,
      fontWeight: "800",
    },
    studentCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 15,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    studentMain: {
      flexDirection: "row",
      alignItems: "center",
    },
    avatar: {
      width: 49,
      height: 49,
      borderRadius: 16,
      backgroundColor: colors.primary + "20",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    avatarText: {
      color: colors.primary,
      fontSize: 20,
      fontWeight: "900",
    },
    studentInfo: {
      flex: 1,
    },
    studentNumber: {
      color: colors.primary,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 0.8,
    },
    studentName: {
      color: colors.heading,
      fontSize: 14,
      fontWeight: "900",
      marginTop: 4,
    },
    studentDepartment: {
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 5,
    },
    detailsHint: {
      color: colors.primary,
      fontSize: 10,
      marginTop: 7,
      fontWeight: "700",
    },
    arrow: {
      color: colors.secondaryText,
      fontSize: 27,
      marginLeft: 5,
    },
    actionRow: {
      flexDirection: "row",
      gap: 9,
      marginTop: 15,
    },
    editButton: {
      flex: 1,
      backgroundColor: colors.primary,
      borderRadius: 9,
      padding: 11,
      alignItems: "center",
    },
    deleteButton: {
      flex: 1,
      backgroundColor: "#DC2626",
      borderRadius: 9,
      padding: 11,
      alignItems: "center",
    },
    saveButton: {
      flex: 1,
      backgroundColor: "#16A34A",
      borderRadius: 9,
      padding: 11,
      alignItems: "center",
    },
    cancelButton: {
      flex: 1,
      backgroundColor: colors.border,
      borderRadius: 9,
      padding: 11,
      alignItems: "center",
    },
    actionText: {
      color: "#FFFFFF",
      fontSize: 11,
      fontWeight: "900",
    },
    cancelText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "900",
    },
  });
