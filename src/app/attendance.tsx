
import React, {
  useCallback,
  useMemo,
  useState,
} from "react";

import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  TextInput,
  Alert,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";

import AppBottomTabs from "../components/app-bottom-tabs";
import { useTheme } from "../context/ThemeContext";

const STUDENTS_KEY = "@my_first_mobile_app_students";
const ATTENDANCE_KEY = "@my_first_mobile_app_attendance";

type Student = {
  id: string;
  name: string;
  department: string;
  email?: string;
  phone?: string;
};

type AttendanceStatus = "Present" | "Absent";

type AttendanceRecord = {
  studentId: string;
  studentName: string;
  department: string;
  date: string;
  status: AttendanceStatus;
};

function getTodayDate() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Timezone-safe date validation
function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);

  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function isStudent(value: unknown): value is Student {
  if (!value || typeof value !== "object") {
    return false;
  }

  const student = value as Record<string, unknown>;

  return (
    typeof student.id === "string" &&
    typeof student.name === "string" &&
    typeof student.department === "string"
  );
}

function isAttendanceRecord(
  value: unknown
): value is AttendanceRecord {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.studentId === "string" &&
    typeof record.studentName === "string" &&
    typeof record.department === "string" &&
    typeof record.date === "string" &&
    (record.status === "Present" ||
      record.status === "Absent")
  );
}

export default function AttendanceScreen() {
  const { colors, isDark } = useTheme();

  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  const [selectedDate, setSelectedDate] = useState(getTodayDate());

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  // Load students and attendance records
  const loadAttendance = useCallback(async () => {
    try {
      setLoading(true);

      const [studentsData, attendanceData] = await Promise.all([
        AsyncStorage.getItem(STUDENTS_KEY),
        AsyncStorage.getItem(ATTENDANCE_KEY),
      ]);

      const parsedStudents: unknown = studentsData
        ? JSON.parse(studentsData)
        : [];

      const parsedRecords: unknown = attendanceData
        ? JSON.parse(attendanceData)
        : [];

      setStudents(
        Array.isArray(parsedStudents)
          ? parsedStudents.filter(isStudent)
          : []
      );

      setRecords(
        Array.isArray(parsedRecords)
          ? parsedRecords.filter(isAttendanceRecord)
          : []
      );
    } catch (error) {
      console.error("Attendance loading error:", error);

      Alert.alert(
        "Loading Error",
        "Unable to load attendance information."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAttendance();
    }, [loadAttendance])
  );

  // Search students
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return students;
    }

    return students.filter(
      (student) =>
        student.name.toLowerCase().includes(query) ||
        student.department.toLowerCase().includes(query)
    );
  }, [students, search]);

  // Records for selected date
  const dailyRecords = useMemo(() => {
    return records.filter(
      (record) => record.date === selectedDate
    );
  }, [records, selectedDate]);

  const getStudentStatus = (studentId: string) => {
    return dailyRecords.find(
      (record) => record.studentId === studentId
    )?.status;
  };

  const presentCount = dailyRecords.filter(
    (record) => record.status === "Present"
  ).length;

  const absentCount = dailyRecords.filter(
    (record) => record.status === "Absent"
  ).length;

  const attendancePercentage =
    students.length > 0
      ? Math.round((presentCount / students.length) * 100)
      : 0;

  // Mark individual student attendance
  const markAttendance = (
    student: Student,
    status: AttendanceStatus
  ) => {
    setRecords((previousRecords) => {
      const updatedRecord: AttendanceRecord = {
        studentId: student.id,
        studentName: student.name,
        department: student.department,
        date: selectedDate,
        status,
      };

      const otherRecords = previousRecords.filter(
        (record) =>
          !(
            record.studentId === student.id &&
            record.date === selectedDate
          )
      );

      return [...otherRecords, updatedRecord];
    });
  };

  // Mark all students as present
  const markAllPresent = () => {
    if (students.length === 0) {
      Alert.alert(
        "No Students",
        "Please add students before recording attendance."
      );
      return;
    }

    setRecords((previousRecords) => {
      const otherDates = previousRecords.filter(
        (record) => record.date !== selectedDate
      );

      const todayRecords: AttendanceRecord[] = students.map(
        (student) => ({
          studentId: student.id,
          studentName: student.name,
          department: student.department,
          date: selectedDate,
          status: "Present",
        })
      );

      return [...otherDates, ...todayRecords];
    });
  };

  // Save attendance
  const saveAttendance = async () => {
    if (!isValidDate(selectedDate)) {
      Alert.alert(
        "Invalid Date",
        "Please enter a valid date in YYYY-MM-DD format."
      );
      return;
    }

    if (selectedDate > getTodayDate()) {
      Alert.alert(
        "Invalid Date",
        "Attendance cannot be recorded for a future date."
      );
      return;
    }

    if (students.length === 0) {
      Alert.alert(
        "No Students",
        "Please add students before recording attendance."
      );
      return;
    }

    if (saving) return;

    try {
      setSaving(true);

      await AsyncStorage.setItem(
        ATTENDANCE_KEY,
        JSON.stringify(records)
      );

      Alert.alert(
        "Success",
        `Attendance saved for ${selectedDate}.`
      );
    } catch (error) {
      console.error("Attendance saving error:", error);

      Alert.alert(
        "Saving Error",
        "Unable to save attendance. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // Open Attendance History
  const openAttendanceHistory = () => {
    router.push("/attendance-history");
  };

  const styles = createStyles(colors);

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top", "left", "right"]}
    >
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>
              STUDENT MANAGEMENT
            </Text>

            <Text style={styles.title}>
              Attendance
            </Text>

            <Text style={styles.subtitle}>
              Manage and track student attendance
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Text style={styles.headerEmoji}>📋</Text>
          </View>
        </View>

        {/* ATTENDANCE HISTORY BUTTON */}
        <Pressable
          onPress={openAttendanceHistory}
          style={({ pressed }) => [
            styles.historyButton,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
        >
          <View style={styles.historyIcon}>
            <Text style={styles.historyEmoji}>📊</Text>
          </View>

          <View style={styles.historyInfo}>
            <Text style={styles.historyTitle}>
              Attendance History
            </Text>

            <Text style={styles.historySubtitle}>
              View saved records and attendance reports
            </Text>
          </View>

          <Text style={styles.historyArrow}>{"→"}</Text>
        </Pressable>

        {/* DATE */}
        <View style={styles.dateCard}>
          <Text style={styles.sectionTitle}>
            Attendance Date
          </Text>

          <TextInput
            style={styles.dateInput}
            value={selectedDate}
            onChangeText={setSelectedDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.secondaryText}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />

          <Text style={styles.helperText}>
            Enter date using YYYY-MM-DD format
          </Text>
        </View>

        {/* STATISTICS */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statEmoji}>👨‍🎓</Text>

            <Text style={styles.statNumber}>
              {students.length}
            </Text>

            <Text style={styles.statLabel}>
              Total Students
            </Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statEmoji}>✅</Text>

            <Text
              style={[
                styles.statNumber,
                { color: "#16A34A" },
              ]}
            >
              {presentCount}
            </Text>

            <Text style={styles.statLabel}>
              Present
            </Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statEmoji}>❌</Text>

            <Text
              style={[
                styles.statNumber,
                { color: "#DC2626" },
              ]}
            >
              {absentCount}
            </Text>

            <Text style={styles.statLabel}>
              Absent
            </Text>
          </View>
        </View>

        {/* ATTENDANCE PERCENTAGE */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.sectionTitle}>
              Attendance Percentage
            </Text>

            <Text style={styles.percentage}>
              {attendancePercentage}%
            </Text>
          </View>

          <View style={styles.progressBackground}>
            <View
              style={[
                styles.progressFill,
                { width: `${attendancePercentage}%` },
              ]}
            />
          </View>

          <Text style={styles.helperText}>
            Based on {students.length} registered students
          </Text>
        </View>

        {/* STUDENT LIST HEADER */}
        <View style={styles.listHeader}>
          <View style={styles.listTitleContainer}>
            <Text style={styles.sectionTitle}>
              Student List
            </Text>

            <Text style={styles.listSubtitle}>
              Mark each student's attendance
            </Text>
          </View>

          <Pressable
            onPress={markAllPresent}
            style={styles.markAllButton}
            disabled={loading || saving}
          >
            <Text style={styles.markAllText}>
              Mark All Present
            </Text>
          </Pressable>
        </View>

        {/* SEARCH */}
        <TextInput
          style={styles.searchInput}
          placeholder="Search students..."
          placeholderTextColor={colors.secondaryText}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />

        {/* STUDENT LIST */}
        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.loader}
          />
        ) : students.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🎓</Text>

            <Text style={styles.emptyTitle}>
              No Students Found
            </Text>

            <Text style={styles.emptyText}>
              Add students first to manage their attendance.
            </Text>

            <Pressable
              style={styles.emptyButton}
              onPress={() => router.push("/students")}
            >
              <Text style={styles.emptyButtonText}>
                Open Students
              </Text>
            </Pressable>
          </View>
        ) : filteredStudents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🔍</Text>

            <Text style={styles.emptyTitle}>
              No Matching Students
            </Text>

            <Text style={styles.emptyText}>
              Try another student name or department.
            </Text>
          </View>
        ) : (
          filteredStudents.map((student) => {
            const status = getStudentStatus(student.id);

            return (
              <View
                key={student.id}
                style={styles.studentCard}
              >
                <View style={styles.studentInfo}>
                  <View style={styles.studentAvatar}>
                    <Text style={styles.avatarText}>
                      {student.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.studentDetails}>
                    <Text style={styles.studentName}>
                      {student.name}
                    </Text>

                    <Text style={styles.department}>
                      {student.department}
                    </Text>
                  </View>
                </View>

                <View style={styles.statusButtons}>
                  <Pressable
                    onPress={() =>
                      markAttendance(student, "Present")
                    }
                    style={[
                      styles.statusButton,
                      styles.presentButton,
                      status === "Present" &&
                        styles.presentSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        status === "Present" &&
                          styles.selectedText,
                      ]}
                    >
                      Present
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() =>
                      markAttendance(student, "Absent")
                    }
                    style={[
                      styles.statusButton,
                      styles.absentButton,
                      status === "Absent" &&
                        styles.absentSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        status === "Absent" &&
                          styles.selectedText,
                      ]}
                    >
                      Absent
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}

        {/* SAVE BUTTON */}
        <Pressable
          onPress={saveAttendance}
          disabled={saving || loading}
          style={[
            styles.saveButton,
            (saving || loading) && styles.disabledButton,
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

        {/* HISTORY BUTTON BOTTOM */}
        <Pressable
          onPress={openAttendanceHistory}
          style={styles.bottomHistoryButton}
        >
          <Text style={styles.bottomHistoryText}>
            View Attendance History {"→"}
          </Text>
        </Pressable>

        <View style={styles.footerSpace} />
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

    scrollContent: {
      padding: 18,
      paddingBottom: 30,
    },

    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 20,
    },

    headerText: {
      flex: 1,
    },

    eyebrow: {
      color: "#2563EB",
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1,
    },

    title: {
      fontSize: 28,
      fontWeight: "900",
      color: colors.heading,
      marginTop: 5,
    },

    subtitle: {
      fontSize: 12,
      color: colors.secondaryText,
      marginTop: 5,
    },

    headerIcon: {
      width: 55,
      height: 55,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },

    headerEmoji: {
      fontSize: 27,
    },

    historyButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#1D4ED8",
      padding: 15,
      borderRadius: 15,
      marginBottom: 18,
    },

    historyIcon: {
      width: 45,
      height: 45,
      borderRadius: 13,
      backgroundColor: "#DBEAFE",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },

    historyEmoji: {
      fontSize: 23,
    },

    historyInfo: {
      flex: 1,
    },

    historyTitle: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "900",
    },

    historySubtitle: {
      color: "#DBEAFE",
      fontSize: 10,
      marginTop: 5,
    },

    historyArrow: {
      color: "#FFFFFF",
      fontSize: 23,
      marginLeft: 8,
    },

    pressed: {
      opacity: 0.75,
    },

    dateCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },

    sectionTitle: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.heading,
    },

    dateInput: {
      height: 48,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.input,
      borderRadius: 10,
      paddingHorizontal: 12,
      marginTop: 12,
      color: colors.text,
      fontSize: 16,
    },

    helperText: {
      fontSize: 11,
      color: colors.secondaryText,
      marginTop: 7,
    },

    statsContainer: {
      flexDirection: "row",
      gap: 9,
      marginBottom: 16,
    },

    statCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 14,
      alignItems: "center",
    },

    statEmoji: {
      fontSize: 19,
      marginBottom: 5,
    },

    statNumber: {
      fontSize: 22,
      fontWeight: "900",
      color: colors.heading,
    },

    statLabel: {
      fontSize: 10,
      color: colors.secondaryText,
      marginTop: 5,
    },

    progressCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 22,
    },

    progressHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    percentage: {
      fontSize: 20,
      fontWeight: "900",
      color: colors.primary,
    },

    progressBackground: {
      height: 10,
      borderRadius: 10,
      backgroundColor: colors.border,
      overflow: "hidden",
      marginTop: 15,
    },

    progressFill: {
      height: "100%",
      backgroundColor: "#16A34A",
      borderRadius: 10,
    },

    listHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },

    listTitleContainer: {
      flex: 1,
    },

    listSubtitle: {
      fontSize: 10,
      color: colors.secondaryText,
      marginTop: 4,
    },

    markAllButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 11,
      paddingVertical: 10,
      borderRadius: 9,
      marginLeft: 8,
    },

    markAllText: {
      color: "#FFFFFF",
      fontSize: 10,
      fontWeight: "800",
    },

    searchInput: {
      height: 46,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.input,
      paddingHorizontal: 13,
      color: colors.text,
      marginBottom: 14,
    },

    studentCard: {
      backgroundColor: colors.card,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginBottom: 10,
    },

    studentInfo: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 12,
    },

    studentAvatar: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.input,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 11,
    },

    avatarText: {
      fontSize: 16,
      fontWeight: "900",
      color: colors.primary,
    },

    studentDetails: {
      flex: 1,
    },

    studentName: {
      fontSize: 14,
      fontWeight: "800",
      color: colors.heading,
    },

    department: {
      fontSize: 11,
      color: colors.secondaryText,
      marginTop: 4,
    },

    statusButtons: {
      flexDirection: "row",
      gap: 9,
    },

    statusButton: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 9,
      alignItems: "center",
      borderWidth: 1,
    },

    presentButton: {
      backgroundColor: "#16A34A15",
      borderColor: "#16A34A",
    },

    absentButton: {
      backgroundColor: "#DC262615",
      borderColor: "#DC2626",
    },

    presentSelected: {
      backgroundColor: "#16A34A",
    },

    absentSelected: {
      backgroundColor: "#DC2626",
    },

    statusText: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.text,
    },

    selectedText: {
      color: "#FFFFFF",
    },

    emptyCard: {
      backgroundColor: colors.card,
      padding: 25,
      borderRadius: 14,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },

    emptyEmoji: {
      fontSize: 30,
      marginBottom: 10,
    },

    emptyTitle: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.heading,
    },

    emptyText: {
      fontSize: 12,
      color: colors.secondaryText,
      textAlign: "center",
      marginTop: 8,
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
      fontSize: 12,
      fontWeight: "800",
    },

    loader: {
      marginVertical: 30,
    },

    saveButton: {
      backgroundColor: colors.primary,
      minHeight: 52,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 18,
    },

    disabledButton: {
      opacity: 0.6,
    },

    saveButtonText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "900",
    },

    bottomHistoryButton: {
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 12,
      minHeight: 48,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 12,
    },

    bottomHistoryText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: "800",
    },

    footerSpace: {
      height: 20,
    },
  });
}
