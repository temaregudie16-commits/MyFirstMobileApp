
import React, {
  useCallback,
  useMemo,
  useState,
} from "react";

import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";

import AppBottomTabs from "../components/app-bottom-tabs";
import { useTheme } from "../context/ThemeContext";

const STUDENTS_KEY = "@my_first_mobile_app_students";
const ATTENDANCE_KEY = "@my_first_mobile_app_attendance";

type AttendanceStatus = "Present" | "Absent";

type Student = {
  id: string;
  name: string;
  department: string;
  email?: string;
  phone?: string;
};

type AttendanceRecord = {
  studentId: string;
  studentName: string;
  department: string;
  date: string;
  status: AttendanceStatus;
};

type DraftAttendance = Record<string, AttendanceStatus>;

function getTodayDate(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsed = new Date(`${date}T00:00:00`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}

function formatDate(date: string): string {
  if (!isValidDate(date)) return date;

  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function isStudent(value: unknown): value is Student {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;

  return (
    (typeof item.id === "string" || typeof item.id === "number") &&
    typeof item.name === "string" &&
    typeof item.department === "string"
  );
}

function isAttendanceRecord(value: unknown): value is AttendanceRecord {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;

  return (
    typeof item.studentId === "string" &&
    typeof item.studentName === "string" &&
    typeof item.department === "string" &&
    typeof item.date === "string" &&
    isValidDate(item.date) &&
    (item.status === "Present" || item.status === "Absent")
  );
}

export default function AttendanceScreen() {
  const { colors, isDark } = useTheme();

  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [draft, setDraft] = useState<DraftAttendance>({});

  const [selectedDate, setSelectedDate] = useState(getTodayDate());
  const [dateInput, setDateInput] = useState(getTodayDate());
  const [search, setSearch] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("All");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const styles = useMemo(() => createStyles(colors), [colors]);

  const loadAttendanceData = useCallback(async () => {
    try {
      const [studentsData, attendanceData] = await Promise.all([
        AsyncStorage.getItem(STUDENTS_KEY),
        AsyncStorage.getItem(ATTENDANCE_KEY),
      ]);

      let loadedStudents: Student[] = [];
      let loadedRecords: AttendanceRecord[] = [];

      if (studentsData) {
        const parsedStudents: unknown = JSON.parse(studentsData);

        if (Array.isArray(parsedStudents)) {
          loadedStudents = parsedStudents
            .filter(isStudent)
            .map((student) => ({
              ...student,
              id: String(student.id),
            }));
        }
      }

      if (attendanceData) {
        const parsedRecords: unknown = JSON.parse(attendanceData);

        if (Array.isArray(parsedRecords)) {
          loadedRecords = parsedRecords.filter(isAttendanceRecord);
        }
      }

      setStudents(loadedStudents);
      setRecords(loadedRecords);

      const todayRecords = loadedRecords.filter(
        (record) => record.date === selectedDate
      );

      const initialDraft: DraftAttendance = {};

      todayRecords.forEach((record) => {
        initialDraft[record.studentId] = record.status;
      });

      setDraft(initialDraft);
    } catch (error) {
      console.error("Attendance loading error:", error);
      Alert.alert(
        "Loading Error",
        "Unable to load students or attendance records."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadAttendanceData();
    }, [loadAttendanceData])
  );

  const departments = useMemo(() => {
    const uniqueDepartments = Array.from(
      new Set(students.map((student) => student.department.trim()))
    ).filter(Boolean);

    return ["All", ...uniqueDepartments.sort()];
  }, [students]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return students.filter((student) => {
      const matchesSearch =
        !query ||
        student.name.toLowerCase().includes(query) ||
        student.id.toLowerCase().includes(query) ||
        student.department.toLowerCase().includes(query);

      const matchesDepartment =
        selectedDepartment === "All" ||
        student.department === selectedDepartment;

      return matchesSearch && matchesDepartment;
    });
  }, [students, search, selectedDepartment]);

  const presentCount = students.filter(
    (student) => draft[student.id] === "Present"
  ).length;

  const absentCount = students.filter(
    (student) => draft[student.id] === "Absent"
  ).length;

  const notMarkedCount = Math.max(
    0,
    students.length - presentCount - absentCount
  );

  const attendanceRate =
    students.length > 0
      ? Math.round((presentCount / students.length) * 100)
      : 0;

  const changeStatus = (
    studentId: string,
    status: AttendanceStatus
  ) => {
    setDraft((previous) => ({
      ...previous,
      [studentId]: status,
    }));
  };

  const markAllPresent = () => {
    if (students.length === 0) {
      Alert.alert("No Students", "Add students before taking attendance.");
      return;
    }

    Alert.alert(
      "Mark All Present",
      `Mark all ${students.length} students as Present for ${formatDate(
        selectedDate
      )}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          onPress: () => {
            const updatedDraft: DraftAttendance = {};

            students.forEach((student) => {
              updatedDraft[student.id] = "Present";
            });

            setDraft(updatedDraft);
          },
        },
      ]
    );
  };

  const clearAttendance = () => {
    Alert.alert(
      "Clear Attendance",
      "Clear all attendance selections for this date? This change will apply after you press Save Attendance.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => setDraft({}),
        },
      ]
    );
  };

  const applySelectedDate = () => {
    const trimmedDate = dateInput.trim();

    if (!isValidDate(trimmedDate)) {
      Alert.alert(
        "Invalid Date",
        "Enter a valid date using YYYY-MM-DD format."
      );
      return;
    }

    if (trimmedDate > getTodayDate()) {
      Alert.alert(
        "Invalid Date",
        "Attendance cannot be taken for a future date."
      );
      return;
    }

    setSelectedDate(trimmedDate);
    setDateInput(trimmedDate);
  };

  const saveAttendance = async () => {
    if (students.length === 0) {
      Alert.alert("No Students", "There are no students to save attendance for.");
      return;
    }

    setSaving(true);

    try {
      const existingRecords = records.filter(
        (record) => record.date !== selectedDate
      );

      const selectedDateRecords: AttendanceRecord[] = students
        .filter((student) => draft[student.id] !== undefined)
        .map((student) => ({
          studentId: student.id,
          studentName: student.name,
          department: student.department,
          date: selectedDate,
          status: draft[student.id],
        }));

      const updatedRecords = [
        ...existingRecords,
        ...selectedDateRecords,
      ];

      await AsyncStorage.setItem(
        ATTENDANCE_KEY,
        JSON.stringify(updatedRecords)
      );

      setRecords(updatedRecords);

      Alert.alert(
        "Success",
        `Attendance saved successfully for ${formatDate(selectedDate)}.`
      );
    } catch (error) {
      console.error("Attendance saving error:", error);
      Alert.alert(
        "Save Failed",
        "Unable to save attendance. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadAttendanceData();
  };

  const getInitials = (name: string) => {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("");
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading attendance...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>STUDENT MANAGEMENT</Text>
            <Text style={styles.title}>Attendance</Text>
            <Text style={styles.subtitle}>
              Track and manage daily student attendance.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Text style={styles.headerIconText}>✓</Text>
          </View>
        </View>

        {/* Date Selection */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Attendance Date</Text>

          <View style={styles.dateRow}>
            <View style={styles.dateInputWrapper}>
              <TextInput
                value={dateInput}
                onChangeText={setDateInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.secondaryText}
                style={styles.dateInput}
                keyboardType="numbers-and-punctuation"
                autoCapitalize="none"
              />
            </View>

            <Pressable
              style={styles.dateButton}
              onPress={applySelectedDate}
            >
              <Text style={styles.dateButtonText}>Apply</Text>
            </Pressable>

            <Pressable
              style={styles.todayButton}
              onPress={() => {
                const today = getTodayDate();
                setDateInput(today);
                setSelectedDate(today);
              }}
            >
              <Text style={styles.todayButtonText}>Today</Text>
            </Pressable>
          </View>

          <Text style={styles.dateHint}>
            Selected: {formatDate(selectedDate)}
          </Text>
        </View>

        {/* Statistics */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, styles.presentCard]}>
            <Text style={styles.statLabel}>Present</Text>
            <Text style={[styles.statValue, styles.presentValue]}>
              {presentCount}
            </Text>
            <Text style={styles.statDescription}>Students present</Text>
          </View>

          <View style={[styles.statCard, styles.absentCard]}>
            <Text style={styles.statLabel}>Absent</Text>
            <Text style={[styles.statValue, styles.absentValue]}>
              {absentCount}
            </Text>
            <Text style={styles.statDescription}>Students absent</Text>
          </View>

          <View style={[styles.statCard, styles.pendingCard]}>
            <Text style={styles.statLabel}>Not Marked</Text>
            <Text style={[styles.statValue, styles.pendingValue]}>
              {notMarkedCount}
            </Text>
            <Text style={styles.statDescription}>Pending records</Text>
          </View>

          <View style={[styles.statCard, styles.rateCard]}>
            <Text style={styles.statLabel}>Attendance Rate</Text>
            <Text style={[styles.statValue, styles.rateValue]}>
              {attendanceRate}%
            </Text>
            <Text style={styles.statDescription}>Of all students</Text>
          </View>
        </View>

        {/* Attendance Progress */}
        <View style={styles.sectionCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.sectionTitle}>Attendance Overview</Text>
            <Text style={styles.progressPercentage}>
              {attendanceRate}%
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${attendanceRate}%` },
              ]}
            />
          </View>

          <View style={styles.progressLegend}>
            <Text style={styles.legendText}>
              Present: {presentCount}
            </Text>
            <Text style={styles.legendText}>
              Total: {students.length}
            </Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionSection}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>

          <View style={styles.actionRow}>
            <Pressable
              style={styles.primaryAction}
              onPress={markAllPresent}
            >
              <Text style={styles.primaryActionText}>
                ✓  Mark All Present
              </Text>
            </Pressable>

            <Pressable
              style={styles.secondaryAction}
              onPress={clearAttendance}
            >
              <Text style={styles.secondaryActionText}>
                Clear All
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Student List */}
        <View style={styles.studentSection}>
          <View style={styles.studentHeader}>
            <View>
              <Text style={styles.sectionTitle}>Student Attendance</Text>
              <Text style={styles.studentSubtitle}>
                {filteredStudents.length} of {students.length} students
              </Text>
            </View>

            <View style={styles.totalBadge}>
              <Text style={styles.totalBadgeText}>
                {students.length} Total
              </Text>
            </View>
          </View>

          {/* Search */}
          <View style={styles.searchContainer}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search name, ID or department..."
              placeholderTextColor={colors.secondaryText}
              style={styles.searchInput}
              autoCapitalize="none"
            />

            {search.length > 0 && (
              <Pressable onPress={() => setSearch("")}>
                <Text style={styles.clearSearch}>×</Text>
              </Pressable>
            )}
          </View>

          {/* Department Filters */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterContainer}
          >
            {departments.map((department) => {
              const active = selectedDepartment === department;

              return (
                <Pressable
                  key={department}
                  onPress={() => setSelectedDepartment(department)}
                  style={[
                    styles.filterChip,
                    active && styles.activeFilterChip,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      active && styles.activeFilterText,
                    ]}
                  >
                    {department}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {students.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>👥</Text>
              <Text style={styles.emptyTitle}>No Students Found</Text>
              <Text style={styles.emptyDescription}>
                Add students first, then you can take attendance.
              </Text>

              <Pressable
                style={styles.emptyButton}
                onPress={() => router.push("/students")}
              >
                <Text style={styles.emptyButtonText}>Manage Students</Text>
              </Pressable>
            </View>
          ) : filteredStudents.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No Matching Students</Text>
              <Text style={styles.emptyDescription}>
                Try another search or department filter.
              </Text>
              <Pressable
                onPress={() => {
                  setSearch("");
                  setSelectedDepartment("All");
                }}
              >
                <Text style={styles.resetText}>Clear Filters</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.studentList}>
              {filteredStudents.map((student, index) => {
                const status = draft[student.id];

                return (
                  <View
                    key={student.id}
                    style={[
                      styles.studentCard,
                      index === filteredStudents.length - 1 &&
                        styles.lastStudentCard,
                    ]}
                  >
                    <View style={styles.studentInfo}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>
                          {getInitials(student.name)}
                        </Text>
                      </View>

                      <View style={styles.studentDetails}>
                        <Text style={styles.studentName} numberOfLines={1}>
                          {student.name}
                        </Text>
                        <Text style={styles.studentMeta}>
                          ID: {student.id}
                        </Text>
                        <Text style={styles.studentDepartment} numberOfLines={1}>
                          {student.department}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.statusActions}>
                      <Pressable
                        onPress={() => changeStatus(student.id, "Present")}
                        style={[
                          styles.statusButton,
                          styles.presentButton,
                          status === "Present" &&
                            styles.selectedPresentButton,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusButtonText,
                            status === "Present" &&
                              styles.selectedStatusText,
                          ]}
                        >
                          P
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => changeStatus(student.id, "Absent")}
                        style={[
                          styles.statusButton,
                          styles.absentButton,
                          status === "Absent" &&
                            styles.selectedAbsentButton,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusButtonText,
                            status === "Absent" &&
                              styles.selectedStatusText,
                          ]}
                        >
                          A
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Save Attendance */}
        <Pressable
          onPress={saveAttendance}
          disabled={saving || students.length === 0}
          style={[
            styles.saveButton,
            (saving || students.length === 0) &&
              styles.disabledSaveButton,
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveButtonText}>
              Save Attendance
            </Text>
          )}
        </Pressable>

        <Text style={styles.saveHint}>
          Changes are saved to your device when you press Save Attendance.
        </Text>

        {/* Navigation Shortcuts */}
        <View style={styles.navigationSection}>
          <Pressable
            style={styles.navigationCard}
            onPress={() => router.push("/attendance-history")}
          >
            <View>
              <Text style={styles.navigationTitle}>Attendance History</Text>
              <Text style={styles.navigationSubtitle}>
                View previous attendance records
              </Text>
            </View>
            <Text style={styles.navigationArrow}>›</Text>
          </Pressable>

          <Pressable
            style={styles.navigationCard}
            onPress={() => router.push("/attendance-reports")}
          >
            <View>
              <Text style={styles.navigationTitle}>Attendance Reports</Text>
              <Text style={styles.navigationSubtitle}>
                View statistics and performance
              </Text>
            </View>
            <Text style={styles.navigationArrow}>›</Text>
          </Pressable>
        </View>
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
    },
    loadingText: {
      marginTop: 12,
      fontSize: 14,
      color: colors.secondaryText,
    },
    scrollContent: {
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 28,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 22,
    },
    eyebrow: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.4,
      marginBottom: 6,
    },
    title: {
      color: colors.heading,
      fontSize: 28,
      fontWeight: "800",
    },
    subtitle: {
      color: colors.secondaryText,
      fontSize: 13,
      marginTop: 5,
    },
    headerIcon: {
      width: 52,
      height: 52,
      borderRadius: 17,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    headerIconText: {
      color: "#FFFFFF",
      fontSize: 28,
      fontWeight: "800",
    },
    sectionCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 16,
    },
    sectionTitle: {
      color: colors.heading,
      fontSize: 16,
      fontWeight: "800",
    },
    dateRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 12,
      gap: 8,
    },
    dateInputWrapper: {
      flex: 1,
      minWidth: 0,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.input,
    },
    dateInput: {
      color: colors.text,
      paddingHorizontal: 12,
      paddingVertical: 11,
      fontSize: 13,
    },
    dateButton: {
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 11,
      backgroundColor: colors.primary,
    },
    dateButtonText: {
      color: "#FFFFFF",
      fontWeight: "800",
      fontSize: 12,
    },
    todayButton: {
      paddingHorizontal: 12,
      paddingVertical: 12,
      borderRadius: 11,
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
    },
    todayButtonText: {
      color: colors.text,
      fontWeight: "700",
      fontSize: 12,
    },
    dateHint: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 9,
    },
    statsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      marginBottom: 16,
    },
    statCard: {
      width: "48%",
      flexGrow: 1,
      minHeight: 112,
      borderRadius: 17,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    presentCard: {
      backgroundColor: colors.card,
    },
    absentCard: {
      backgroundColor: colors.card,
    },
    pendingCard: {
      backgroundColor: colors.card,
    },
    rateCard: {
      backgroundColor: colors.card,
    },
    statLabel: {
      color: colors.secondaryText,
      fontSize: 12,
      fontWeight: "700",
    },
    statValue: {
      fontSize: 27,
      fontWeight: "900",
      marginTop: 8,
    },
    presentValue: {
      color: "#16A36A",
    },
    absentValue: {
      color: "#E05252",
    },
    pendingValue: {
      color: "#D99A24",
    },
    rateValue: {
      color: colors.primary,
    },
    statDescription: {
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 3,
    },
    progressHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    progressPercentage: {
      color: colors.primary,
      fontSize: 18,
      fontWeight: "900",
    },
    progressTrack: {
      height: 10,
      borderRadius: 20,
      backgroundColor: colors.input,
      overflow: "hidden",
      marginTop: 15,
    },
    progressFill: {
      height: "100%",
      borderRadius: 20,
      backgroundColor: colors.primary,
    },
    progressLegend: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 9,
    },
    legendText: {
      color: colors.secondaryText,
      fontSize: 11,
      fontWeight: "600",
    },
    actionSection: {
      marginBottom: 22,
    },
    actionRow: {
      flexDirection: "row",
      gap: 10,
      marginTop: 12,
    },
    primaryAction: {
      flex: 1,
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryActionText: {
      color: "#FFFFFF",
      fontWeight: "800",
      fontSize: 12,
    },
    secondaryAction: {
      paddingHorizontal: 18,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    secondaryActionText: {
      color: colors.text,
      fontWeight: "700",
      fontSize: 12,
    },
    studentSection: {
      marginBottom: 20,
    },
    studentHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 13,
    },
    studentSubtitle: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 4,
    },
    totalBadge: {
      backgroundColor: colors.input,
      borderRadius: 20,
      paddingHorizontal: 11,
      paddingVertical: 7,
    },
    totalBadgeText: {
      color: colors.primary,
      fontWeight: "800",
      fontSize: 11,
    },
    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.input,
      paddingHorizontal: 12,
      marginBottom: 13,
    },
    searchIcon: {
      color: colors.secondaryText,
      fontSize: 23,
      marginRight: 8,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      paddingVertical: 13,
    },
    clearSearch: {
      color: colors.secondaryText,
      fontSize: 23,
      paddingHorizontal: 5,
    },
    filterContainer: {
      gap: 8,
      paddingBottom: 13,
    },
    filterChip: {
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    activeFilterChip: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterText: {
      color: colors.secondaryText,
      fontSize: 11,
      fontWeight: "700",
    },
    activeFilterText: {
      color: "#FFFFFF",
    },
    studentList: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
    },
    studentCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 8,
    },
    lastStudentCard: {
      borderBottomWidth: 0,
    },
    studentInfo: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      minWidth: 0,
    },
    avatar: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: colors.input,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    avatarText: {
      color: colors.primary,
      fontWeight: "900",
      fontSize: 13,
    },
    studentDetails: {
      flex: 1,
      minWidth: 0,
    },
    studentName: {
      color: colors.heading,
      fontSize: 13,
      fontWeight: "800",
    },
    studentMeta: {
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 3,
    },
    studentDepartment: {
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 2,
    },
    statusActions: {
      flexDirection: "row",
      gap: 7,
    },
    statusButton: {
      width: 34,
      height: 34,
      borderRadius: 11,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    presentButton: {
      borderColor: "#16A36A",
      backgroundColor: "transparent",
    },
    absentButton: {
      borderColor: "#E05252",
      backgroundColor: "transparent",
    },
    selectedPresentButton: {
      backgroundColor: "#16A36A",
    },
    selectedAbsentButton: {
      backgroundColor: "#E05252",
    },
    statusButtonText: {
      color: colors.text,
      fontWeight: "900",
      fontSize: 12,
    },
    selectedStatusText: {
      color: "#FFFFFF",
    },
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      padding: 28,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    emptyIcon: {
      fontSize: 35,
      marginBottom: 10,
    },
    emptyTitle: {
      color: colors.heading,
      fontSize: 16,
      fontWeight: "800",
      textAlign: "center",
    },
    emptyDescription: {
      color: colors.secondaryText,
      fontSize: 12,
      lineHeight: 19,
      textAlign: "center",
      marginTop: 7,
    },
    emptyButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 10,
      marginTop: 15,
    },
    emptyButtonText: {
      color: "#FFFFFF",
      fontWeight: "800",
      fontSize: 12,
    },
    resetText: {
      color: colors.primary,
      fontWeight: "800",
      marginTop: 14,
      fontSize: 12,
    },
    saveButton: {
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 2,
    },
    disabledSaveButton: {
      opacity: 0.55,
    },
    saveButtonText: {
      color: "#FFFFFF",
      fontWeight: "900",
      fontSize: 14,
    },
    saveHint: {
      color: colors.secondaryText,
      fontSize: 10,
      textAlign: "center",
      marginTop: 9,
      marginBottom: 22,
    },
    navigationSection: {
      gap: 10,
      marginBottom: 20,
    },
    navigationCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 16,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    navigationTitle: {
      color: colors.heading,
      fontWeight: "800",
      fontSize: 13,
    },
    navigationSubtitle: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 5,
    },
    navigationArrow: {
      color: colors.primary,
      fontSize: 28,
      fontWeight: "500",
    },
  });
}
