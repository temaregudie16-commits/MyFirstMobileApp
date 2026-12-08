
import React, {
  useCallback,
  useMemo,
  useState,
} from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Image,
  Alert,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import AppBottomTabs from "../components/app-bottom-tabs";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

// --------------------------------------------------
// STORAGE KEYS
// --------------------------------------------------

const STUDENTS_KEY = "@my_first_mobile_app_students";
const ATTENDANCE_KEY = "@my_first_mobile_app_attendance";
const PROFILE_PHOTO_KEY = "@my_first_mobile_app_profile_photo";
const PROFILE_NAME_KEY = "@my_first_mobile_app_profile_name";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

type Student = {
  id: string;
  name: string;
  department: string;
};

type AttendanceRecord = {
  studentId: string;
  studentName: string;
  department: string;
  date: string;
  status: "Present" | "Absent";
};

type DepartmentStatistic = {
  name: string;
  count: number;
  percentage: number;
};

// --------------------------------------------------
// VALIDATION
// --------------------------------------------------

function isStudent(item: unknown): item is Student {
  if (!item || typeof item !== "object") {
    return false;
  }

  const student = item as Record<string, unknown>;

  return (
    (typeof student.id === "string" ||
      typeof student.id === "number") &&
    typeof student.name === "string" &&
    typeof student.department === "string"
  );
}

function isAttendanceRecord(
  item: unknown
): item is AttendanceRecord {
  if (!item || typeof item !== "object") {
    return false;
  }

  const record = item as Record<string, unknown>;

  return (
    typeof record.studentId === "string" &&
    typeof record.studentName === "string" &&
    typeof record.department === "string" &&
    typeof record.date === "string" &&
    (record.status === "Present" ||
      record.status === "Absent")
  );
}

// --------------------------------------------------
// DATE HELPERS
// --------------------------------------------------

function getTodayDate(): string {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(date: string): string {
  const parts = date.split("-");

  if (parts.length !== 3) {
    return date;
  }

  const [year, month, day] = parts;

  return `${day}/${month}/${year}`;
}

// --------------------------------------------------
// MAIN SCREEN
// --------------------------------------------------

export default function HomeScreen() {
  const { isDark, colors, isThemeLoading } = useTheme();

  const { userEmail, logout } = useAuth();

  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);

  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [profileName, setProfileName] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // --------------------------------------------------
  // LOAD DASHBOARD DATA
  // --------------------------------------------------

  const loadDashboard = useCallback(async () => {
    try {
      const [
        savedStudents,
        savedAttendance,
        savedPhoto,
        savedName,
      ] = await Promise.all([
        AsyncStorage.getItem(STUDENTS_KEY),
        AsyncStorage.getItem(ATTENDANCE_KEY),
        AsyncStorage.getItem(PROFILE_PHOTO_KEY),
        AsyncStorage.getItem(PROFILE_NAME_KEY),
      ]);

      // Students
      if (savedStudents) {
        try {
          const parsed: unknown = JSON.parse(savedStudents);

          if (Array.isArray(parsed)) {
            setStudents(
              parsed
                .filter(isStudent)
                .map((student) => ({
                  ...student,
                  id: String(student.id),
                }))
            );
          } else {
            setStudents([]);
          }
        } catch {
          setStudents([]);
        }
      } else {
        setStudents([]);
      }

      // Attendance
      if (savedAttendance) {
        try {
          const parsed: unknown = JSON.parse(savedAttendance);

          if (Array.isArray(parsed)) {
            setAttendance(parsed.filter(isAttendanceRecord));
          } else {
            setAttendance([]);
          }
        } catch {
          setAttendance([]);
        }
      } else {
        setAttendance([]);
      }

      // Profile photo
      setProfilePhoto(savedPhoto || null);

      // Profile name
      setProfileName(savedName || "");
    } catch (error) {
      console.error("Dashboard loading error:", error);

      Alert.alert(
        "Loading Error",
        "Unable to load dashboard information."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadDashboard();
  };

  // --------------------------------------------------
  // TODAY'S ATTENDANCE
  // --------------------------------------------------

  const today = getTodayDate();

  const todayAttendance = useMemo(() => {
    const studentIds = new Set(
      students.map((student) => student.id)
    );

    // Keep only today's records belonging to registered students.
    // If duplicate records exist, the last record is used.
    const recordsMap = new Map<string, AttendanceRecord>();

    attendance
      .filter(
        (record) =>
          record.date === today &&
          studentIds.has(record.studentId)
      )
      .forEach((record) => {
        recordsMap.set(record.studentId, record);
      });

    return Array.from(recordsMap.values());
  }, [attendance, students, today]);

  const presentCount = todayAttendance.filter(
    (record) => record.status === "Present"
  ).length;

  const absentCount = todayAttendance.filter(
    (record) => record.status === "Absent"
  ).length;

  const totalStudents = students.length;

  const notMarkedCount = Math.max(
    0,
    totalStudents - presentCount - absentCount
  );

  const attendanceRate =
    totalStudents > 0
      ? Math.round((presentCount / totalStudents) * 100)
      : 0;

  // --------------------------------------------------
  // DEPARTMENT ANALYTICS
  // --------------------------------------------------

  const departmentStatistics = useMemo<DepartmentStatistic[]>(() => {
    const grouped = new Map<string, number>();

    students.forEach((student) => {
      const department = student.department.trim() || "Other";

      grouped.set(
        department,
        (grouped.get(department) || 0) + 1
      );
    });

    return Array.from(grouped.entries())
      .map(([name, count]) => ({
        name,
        count,
        percentage:
          totalStudents > 0
            ? Math.round((count / totalStudents) * 100)
            : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [students, totalStudents]);

  // --------------------------------------------------
  // RECENT STUDENTS
  // --------------------------------------------------

  const recentStudents = useMemo(() => {
    return [...students].slice(-5).reverse();
  }, [students]);

  // --------------------------------------------------
  // RECENT ATTENDANCE RECORDS
  // --------------------------------------------------

  const recentAttendance = useMemo(() => {
    return [...attendance]
      .filter((record) => {
        return students.some(
          (student) => student.id === record.studentId
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [attendance, students]);

  // --------------------------------------------------
  // GREETING
  // --------------------------------------------------

  const displayName =
    profileName.trim() ||
    (userEmail ? userEmail.split("@")[0] : "Administrator");

  const firstLetter =
    displayName.charAt(0).toUpperCase() || "A";

  // --------------------------------------------------
  // NAVIGATION
  // --------------------------------------------------

  const openStudents = () => {
    router.push("/students");
  };

  const openAttendance = () => {
    router.push("/attendance");
  };

  const openAttendanceHistory = () => {
    router.push("/attendance-history");
  };

  const openAttendanceReports = () => {
    router.push("/attendance-reports");
  };

  const openProfile = () => {
    router.push("/profile");
  };

  const openSettings = () => {
    router.push("/settings");
  };

  const openApiUsers = () => {
    router.push("/api-users");
  };

  const openExplore = () => {
    router.push("/explore");
  };

  const openStudentDetails = (studentId: string) => {
    router.push({
      pathname: "/student-details",
      params: { id: studentId },
    });
  };

  // --------------------------------------------------
  // LOGOUT
  // --------------------------------------------------

  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            try {
              await logout();
            } catch (error) {
              console.error("Logout error:", error);

              Alert.alert(
                "Logout Error",
                "Unable to logout. Please try again."
              );
            }
          },
        },
      ]
    );
  };

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (isThemeLoading || loading) {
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

        <ActivityIndicator
          size="large"
          color={colors.primary}
        />

        <Text
          style={[
            styles.loadingText,
            { color: colors.text },
          ]}
        >
          Loading Dashboard...
        </Text>
      </SafeAreaView>
    );
  }

  // --------------------------------------------------
  // MAIN UI
  // --------------------------------------------------

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: colors.background },
      ]}
      edges={["top"]}
    >
      <StatusBar
  barStyle={isDark ? "light-content" : "dark-content"}
/>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* ==========================================
            HEADER
        ========================================== */}

        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.eyebrow}>
              STUDENT MANAGEMENT SYSTEM
            </Text>

            <Text
              style={[
                styles.pageTitle,
                { color: colors.heading },
              ]}
            >
              Admin Dashboard
            </Text>

            <Text
              style={[
                styles.headerDate,
                { color: colors.secondaryText },
              ]}
            >
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </Text>
          </View>

          <Pressable
            onPress={openProfile}
            style={[
              styles.profileButton,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            {profilePhoto ? (
              <Image
                source={{ uri: profilePhoto }}
                style={styles.profileImage}
              />
            ) : (
              <Text
                style={[
                  styles.profileInitial,
                  { color: colors.primary },
                ]}
              >
                {firstLetter}
              </Text>
            )}
          </Pressable>
        </View>

        {/* ==========================================
            WELCOME CARD
        ========================================== */}

        <View style={styles.welcomeCard}>
          <View style={styles.welcomeContent}>
            <Text style={styles.welcomeEyebrow}>
              WELCOME BACK
            </Text>

            <Text style={styles.welcomeTitle}>
              Hello, {displayName}!
            </Text>

            <Text style={styles.welcomeDescription}>
              Manage your students and monitor academic
              attendance from one place.
            </Text>

            <Pressable
              style={styles.welcomeButton}
              onPress={openStudents}
            >
              <Text style={styles.welcomeButtonText}>
                Manage Students →
              </Text>
            </Pressable>
          </View>

          <Text style={styles.welcomeEmoji}>🎓</Text>
        </View>

        {/* ==========================================
            QUICK ACTIONS
        ========================================== */}

        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.heading },
            ]}
          >
            Quick Actions
          </Text>
        </View>

        <View style={styles.quickActions}>
          <Pressable
            onPress={openStudents}
            style={[
              styles.quickActionCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.quickActionEmoji}>👨‍🎓</Text>
            <Text
              style={[
                styles.quickActionTitle,
                { color: colors.heading },
              ]}
            >
              Students
            </Text>
            <Text
              style={[
                styles.quickActionDescription,
                { color: colors.secondaryText },
              ]}
            >
              Manage records
            </Text>
          </Pressable>

          <Pressable
            onPress={openAttendance}
            style={[
              styles.quickActionCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.quickActionEmoji}>📋</Text>
            <Text
              style={[
                styles.quickActionTitle,
                { color: colors.heading },
              ]}
            >
              Attendance
            </Text>
            <Text
              style={[
                styles.quickActionDescription,
                { color: colors.secondaryText },
              ]}
            >
              Mark attendance
            </Text>
          </Pressable>

          <Pressable
            onPress={openAttendanceHistory}
            style={[
              styles.quickActionCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.quickActionEmoji}>📅</Text>
            <Text
              style={[
                styles.quickActionTitle,
                { color: colors.heading },
              ]}
            >
              History
            </Text>
            <Text
              style={[
                styles.quickActionDescription,
                { color: colors.secondaryText },
              ]}
            >
              View records
            </Text>
          </Pressable>

          <Pressable
            onPress={openAttendanceReports}
            style={[
              styles.quickActionCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.quickActionEmoji}>📊</Text>
            <Text
              style={[
                styles.quickActionTitle,
                { color: colors.heading },
              ]}
            >
              Reports
            </Text>
            <Text
              style={[
                styles.quickActionDescription,
                { color: colors.secondaryText },
              ]}
            >
              View analytics
            </Text>
          </Pressable>
        </View>

        {/* ==========================================
            OVERVIEW
        ========================================== */}

        <View style={styles.sectionHeader}>
          <View>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.heading },
              ]}
            >
              Dashboard Overview
            </Text>

            <Text
              style={[
                styles.sectionSubtitle,
                { color: colors.secondaryText },
              ]}
            >
              Your student statistics
            </Text>
          </View>

          <Pressable onPress={openStudents}>
            <Text
              style={[
                styles.viewAllText,
                { color: colors.primary },
              ]}
            >
              View All
            </Text>
          </Pressable>
        </View>

        <View style={styles.statisticsGrid}>
          <View
            style={[
              styles.statCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.statIcon,
                { backgroundColor: "#DBEAFE" },
              ]}
            >
              <Text style={styles.statEmoji}>👨‍🎓</Text>
            </View>

            <Text
              style={[
                styles.statNumber,
                { color: colors.heading },
              ]}
            >
              {totalStudents}
            </Text>

            <Text
              style={[
                styles.statLabel,
                { color: colors.secondaryText },
              ]}
            >
              Total Students
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.statIcon,
                { backgroundColor: "#DCFCE7" },
              ]}
            >
              <Text style={styles.statEmoji}>✅</Text>
            </View>

            <Text
              style={[
                styles.statNumber,
                { color: "#16A34A" },
              ]}
            >
              {presentCount}
            </Text>

            <Text
              style={[
                styles.statLabel,
                { color: colors.secondaryText },
              ]}
            >
              Present Today
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.statIcon,
                { backgroundColor: "#FEE2E2" },
              ]}
            >
              <Text style={styles.statEmoji}>❌</Text>
            </View>

            <Text
              style={[
                styles.statNumber,
                { color: "#DC2626" },
              ]}
            >
              {absentCount}
            </Text>

            <Text
              style={[
                styles.statLabel,
                { color: colors.secondaryText },
              ]}
            >
              Absent Today
            </Text>
          </View>

          <View
            style={[
              styles.statCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.statIcon,
                { backgroundColor: "#FEF3C7" },
              ]}
            >
              <Text style={styles.statEmoji}>⏳</Text>
            </View>

            <Text
              style={[
                styles.statNumber,
                { color: "#D97706" },
              ]}
            >
              {notMarkedCount}
            </Text>

            <Text
              style={[
                styles.statLabel,
                { color: colors.secondaryText },
              ]}
            >
              Not Marked
            </Text>
          </View>
        </View>

        {/* ==========================================
            ATTENDANCE RATE
        ========================================== */}

        <View
          style={[
            styles.attendanceCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.attendanceHeader}>
            <View style={styles.attendanceTitleArea}>
              <Text
                style={[
                  styles.cardTitle,
                  { color: colors.heading },
                ]}
              >
                Today's Attendance
              </Text>

              <Text
                style={[
                  styles.cardSubtitle,
                  { color: colors.secondaryText },
                ]}
              >
                {formatDate(today)}
              </Text>
            </View>

            <Text
              style={[
                styles.attendancePercentage,
                { color: colors.primary },
              ]}
            >
              {attendanceRate}%
            </Text>
          </View>

          <View
            style={[
              styles.progressBackground,
              {
                backgroundColor: isDark
                  ? "#334155"
                  : "#E5E7EB",
              },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${attendanceRate}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>

          <View style={styles.attendanceLegend}>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: "#16A34A" },
                ]}
              />
              <Text
                style={[
                  styles.legendText,
                  { color: colors.secondaryText },
                ]}
              >
                Present: {presentCount}
              </Text>
            </View>

            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: "#DC2626" },
                ]}
              />
              <Text
                style={[
                  styles.legendText,
                  { color: colors.secondaryText },
                ]}
              >
                Absent: {absentCount}
              </Text>
            </View>

            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: "#D97706" },
                ]}
              />
              <Text
                style={[
                  styles.legendText,
                  { color: colors.secondaryText },
                ]}
              >
                Not Marked: {notMarkedCount}
              </Text>
            </View>
          </View>

          <Pressable
            style={[
              styles.outlineButton,
              { borderColor: colors.primary },
            ]}
            onPress={openAttendance}
          >
            <Text
              style={[
                styles.outlineButtonText,
                { color: colors.primary },
              ]}
            >
              Manage Today's Attendance →
            </Text>
          </Pressable>
        </View>

        {/* ==========================================
            DEPARTMENT ANALYTICS
        ========================================== */}

        <View style={styles.sectionHeader}>
          <View>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.heading },
              ]}
            >
              Department Analytics
            </Text>

            <Text
              style={[
                styles.sectionSubtitle,
                { color: colors.secondaryText },
              ]}
            >
              Student distribution by department
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.departmentCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          {departmentStatistics.length === 0 ? (
            <View style={styles.emptySmall}>
              <Text style={styles.emptyEmoji}>📊</Text>

              <Text
                style={[
                  styles.emptyText,
                  { color: colors.secondaryText },
                ]}
              >
                No department data available yet.
              </Text>
            </View>
          ) : (
            departmentStatistics.map((department) => (
              <View
                key={department.name}
                style={styles.departmentItem}
              >
                <View style={styles.departmentHeader}>
                  <Text
                    style={[
                      styles.departmentName,
                      { color: colors.heading },
                    ]}
                    numberOfLines={1}
                  >
                    {department.name}
                  </Text>

                  <Text
                    style={[
                      styles.departmentCount,
                      { color: colors.secondaryText },
                    ]}
                  >
                    {department.count} students · {department.percentage}%
                  </Text>
                </View>

                <View
                  style={[
                    styles.departmentProgressBackground,
                    {
                      backgroundColor: isDark
                        ? "#334155"
                        : "#E5E7EB",
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.departmentProgressFill,
                      {
                        width: `${department.percentage}%`,
                        backgroundColor: colors.primary,
                      },
                    ]}
                  />
                </View>
              </View>
            ))
          )}
        </View>

        {/* ==========================================
            RECENT STUDENTS
        ========================================== */}

        <View style={styles.sectionHeader}>
          <View>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.heading },
              ]}
            >
              Recent Students
            </Text>

            <Text
              style={[
                styles.sectionSubtitle,
                { color: colors.secondaryText },
              ]}
            >
              Recently listed student records
            </Text>
          </View>

          <Pressable onPress={openStudents}>
            <Text
              style={[
                styles.viewAllText,
                { color: colors.primary },
              ]}
            >
              View All
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.listCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          {recentStudents.length === 0 ? (
            <View style={styles.emptySmall}>
              <Text style={styles.emptyEmoji}>👨‍🎓</Text>

              <Text
                style={[
                  styles.emptyText,
                  { color: colors.secondaryText },
                ]}
              >
                No students registered yet.
              </Text>

              <Pressable
                style={styles.smallPrimaryButton}
                onPress={openStudents}
              >
                <Text style={styles.smallPrimaryButtonText}>
                  Open Students
                </Text>
              </Pressable>
            </View>
          ) : (
            recentStudents.map((student, index) => (
              <Pressable
                key={student.id}
                onPress={() => openStudentDetails(student.id)}
                style={[
                  styles.studentRow,
                  index !== recentStudents.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.studentAvatar,
                    {
                      backgroundColor: isDark
                        ? "#1E3A5F"
                        : "#DBEAFE",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.studentAvatarText,
                      {
                        color: isDark
                          ? "#93C5FD"
                          : "#1D4ED8",
                      },
                    ]}
                  >
                    {student.name.charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View style={styles.studentInfo}>
                  <Text
                    style={[
                      styles.studentName,
                      { color: colors.heading },
                    ]}
                    numberOfLines={1}
                  >
                    {student.name}
                  </Text>

                  <Text
                    style={[
                      styles.studentDepartment,
                      { color: colors.secondaryText },
                    ]}
                    numberOfLines={1}
                  >
                    {student.department}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.studentArrow,
                    { color: colors.primary },
                  ]}
                >
                  →
                </Text>
              </Pressable>
            ))
          )}
        </View>

        {/* ==========================================
            RECENT ATTENDANCE
        ========================================== */}

        <View style={styles.sectionHeader}>
          <View>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.heading },
              ]}
            >
              Recent Attendance Records
            </Text>

            <Text
              style={[
                styles.sectionSubtitle,
                { color: colors.secondaryText },
              ]}
            >
              Latest saved attendance records
            </Text>
          </View>

          <Pressable onPress={openAttendanceHistory}>
            <Text
              style={[
                styles.viewAllText,
                { color: colors.primary },
              ]}
            >
              View All
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.listCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          {recentAttendance.length === 0 ? (
            <View style={styles.emptySmall}>
              <Text style={styles.emptyEmoji}>📭</Text>

              <Text
                style={[
                  styles.emptyText,
                  { color: colors.secondaryText },
                ]}
              >
                No attendance records available.
              </Text>

              <Pressable
                style={styles.smallPrimaryButton}
                onPress={openAttendance}
              >
                <Text style={styles.smallPrimaryButtonText}>
                  Mark Attendance
                </Text>
              </Pressable>
            </View>
          ) : (
            recentAttendance.map((record, index) => (
              <View
                key={`${record.studentId}-${record.date}-${index}`}
                style={[
                  styles.attendanceRow,
                  index !== recentAttendance.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <View style={styles.attendanceRecordInfo}>
                  <Text
                    style={[
                      styles.studentName,
                      { color: colors.heading },
                    ]}
                    numberOfLines={1}
                  >
                    {record.studentName}
                  </Text>

                  <Text
                    style={[
                      styles.studentDepartment,
                      { color: colors.secondaryText },
                    ]}
                  >
                    {record.department} · {formatDate(record.date)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor:
                        record.status === "Present"
                          ? isDark
                            ? "#14532D"
                            : "#DCFCE7"
                          : isDark
                            ? "#7F1D1D"
                            : "#FEE2E2",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      {
                        color:
                          record.status === "Present"
                            ? isDark
                              ? "#86EFAC"
                              : "#15803D"
                            : isDark
                              ? "#FCA5A5"
                              : "#B91C1C",
                      },
                    ]}
                  >
                    {record.status}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* ==========================================
            MORE OPTIONS
        ========================================== */}

        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.heading },
            ]}
          >
            More Options
          </Text>
        </View>

        <View
          style={[
            styles.moreOptionsCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <Pressable
            style={styles.optionRow}
            onPress={openApiUsers}
          >
            <Text style={styles.optionEmoji}>🌐</Text>

            <Text
              style={[
                styles.optionText,
                { color: colors.heading },
              ]}
            >
              API Users
            </Text>

            <Text style={styles.optionArrow}>→</Text>
          </Pressable>

          <View
            style={[
              styles.optionDivider,
              { backgroundColor: colors.border },
            ]}
          />

          <Pressable
            style={styles.optionRow}
            onPress={openExplore}
          >
            <Text style={styles.optionEmoji}>🧭</Text>

            <Text
              style={[
                styles.optionText,
                { color: colors.heading },
              ]}
            >
              Explore
            </Text>

            <Text style={styles.optionArrow}>→</Text>
          </Pressable>

          <View
            style={[
              styles.optionDivider,
              { backgroundColor: colors.border },
            ]}
          />

          <Pressable
            style={styles.optionRow}
            onPress={openProfile}
          >
            <Text style={styles.optionEmoji}>👤</Text>

            <Text
              style={[
                styles.optionText,
                { color: colors.heading },
              ]}
            >
              My Profile
            </Text>

            <Text style={styles.optionArrow}>→</Text>
          </Pressable>

          <View
            style={[
              styles.optionDivider,
              { backgroundColor: colors.border },
            ]}
          />

          <Pressable
            style={styles.optionRow}
            onPress={openSettings}
          >
            <Text style={styles.optionEmoji}>⚙️</Text>

            <Text
              style={[
                styles.optionText,
                { color: colors.heading },
              ]}
            >
              Settings
            </Text>

            <Text style={styles.optionArrow}>→</Text>
          </Pressable>
        </View>

        {/* ==========================================
            LOGOUT
        ========================================== */}

        <Pressable
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <Text style={styles.logoutButtonText}>
            Logout
          </Text>
        </Pressable>

        {/* ==========================================
            FOOTER
        ========================================== */}

        <View style={styles.footer}>
          <Text
            style={[
              styles.footerText,
              { color: colors.secondaryText },
            ]}
          >
            Student Management System
          </Text>

          <Text
            style={[
              styles.footerSubtext,
              { color: colors.secondaryText },
            ]}
          >
            Admin Dashboard
          </Text>
        </View>
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 12,
  },

  content: {
    padding: 18,
    paddingBottom: 35,
  },

  // Header

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },

  headerLeft: {
    flex: 1,
  },

  eyebrow: {
    color: "#2563EB",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.2,
  },

  pageTitle: {
    fontSize: 25,
    fontWeight: "900",
    marginTop: 5,
  },

  headerDate: {
    fontSize: 10,
    marginTop: 5,
  },

  profileButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginLeft: 12,
  },

  profileImage: {
    width: "100%",
    height: "100%",
  },

  profileInitial: {
    fontSize: 21,
    fontWeight: "900",
  },

  // Welcome

  welcomeCard: {
    backgroundColor: "#1D4ED8",
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 25,
    overflow: "hidden",
  },

  welcomeContent: {
    flex: 1,
    paddingRight: 5,
  },

  welcomeEyebrow: {
    color: "#BFDBFE",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.2,
  },

  welcomeTitle: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "900",
    marginTop: 7,
  },

  welcomeDescription: {
    color: "#DBEAFE",
    fontSize: 11,
    lineHeight: 17,
    marginTop: 8,
    maxWidth: 250,
  },

  welcomeButton: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 9,
    alignSelf: "flex-start",
    marginTop: 15,
  },

  welcomeButtonText: {
    color: "#1D4ED8",
    fontSize: 10,
    fontWeight: "900",
  },

  welcomeEmoji: {
    fontSize: 43,
    marginLeft: 5,
  },

  // Sections

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    marginTop: 5,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "900",
  },

  sectionSubtitle: {
    fontSize: 10,
    marginTop: 4,
  },

  viewAllText: {
    fontSize: 11,
    fontWeight: "900",
  },

  // Quick Actions

  quickActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
    marginBottom: 25,
  },

  quickActionCard: {
    width: "48.5%",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },

  quickActionEmoji: {
    fontSize: 23,
    marginBottom: 9,
  },

  quickActionTitle: {
    fontSize: 12,
    fontWeight: "900",
  },

  quickActionDescription: {
    fontSize: 9,
    marginTop: 4,
  },

  // Statistics

  statisticsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
    marginBottom: 18,
  },

  statCard: {
    width: "48.5%",
    borderWidth: 1,
    borderRadius: 15,
    padding: 14,
  },

  statIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },

  statEmoji: {
    fontSize: 19,
  },

  statNumber: {
    fontSize: 25,
    fontWeight: "900",
  },

  statLabel: {
    fontSize: 10,
    marginTop: 4,
    fontWeight: "600",
  },

  // Attendance

  attendanceCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 25,
  },

  attendanceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  attendanceTitleArea: {
    flex: 1,
  },

  cardTitle: {
    fontSize: 14,
    fontWeight: "900",
  },

  cardSubtitle: {
    fontSize: 10,
    marginTop: 4,
  },

  attendancePercentage: {
    fontSize: 24,
    fontWeight: "900",
  },

  progressBackground: {
    height: 10,
    borderRadius: 20,
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: 20,
  },

  attendanceLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 13,
    rowGap: 10,
    marginTop: 16,
  },

  legendItem: {
    flexDirection: "row",
    alignItems: "center",
  },

  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 5,
    marginRight: 5,
  },

  legendText: {
    fontSize: 9,
    fontWeight: "700",
  },

  outlineButton: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 17,
  },

  outlineButtonText: {
    fontSize: 10,
    fontWeight: "900",
  },

  // Department Analytics

  departmentCard: {
    borderWidth: 1,
    borderRadius: 15,
    padding: 15,
    marginBottom: 25,
  },

  departmentItem: {
    marginBottom: 17,
  },

  departmentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },

  departmentName: {
    flex: 1,
    fontSize: 11,
    fontWeight: "800",
    marginRight: 8,
  },

  departmentCount: {
    fontSize: 9,
    fontWeight: "700",
  },

  departmentProgressBackground: {
    height: 7,
    borderRadius: 20,
    overflow: "hidden",
  },

  departmentProgressFill: {
    height: "100%",
    borderRadius: 20,
  },

  // Lists

  listCard: {
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 13,
    marginBottom: 25,
  },

  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
  },

  studentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  studentAvatarText: {
    fontSize: 16,
    fontWeight: "900",
  },

  studentInfo: {
    flex: 1,
    paddingRight: 8,
  },

  studentName: {
    fontSize: 11,
    fontWeight: "900",
  },

  studentDepartment: {
    fontSize: 9,
    marginTop: 4,
  },

  studentArrow: {
    fontSize: 19,
    fontWeight: "900",
  },

  attendanceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
  },

  attendanceRecordInfo: {
    flex: 1,
    paddingRight: 8,
  },

  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  statusText: {
    fontSize: 9,
    fontWeight: "900",
  },

  // Empty States

  emptySmall: {
    alignItems: "center",
    paddingVertical: 23,
  },

  emptyEmoji: {
    fontSize: 30,
    marginBottom: 9,
  },

  emptyText: {
    fontSize: 10,
    textAlign: "center",
    lineHeight: 16,
  },

  smallPrimaryButton: {
    backgroundColor: "#2563EB",
    borderRadius: 9,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginTop: 13,
  },

  smallPrimaryButtonText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },

  // More Options

  moreOptionsCard: {
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 14,
    marginBottom: 20,
  },

  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
  },

  optionEmoji: {
    fontSize: 18,
    marginRight: 12,
  },

  optionText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "800",
  },

  optionArrow: {
    color: "#2563EB",
    fontSize: 17,
    fontWeight: "900",
  },

  optionDivider: {
    height: 1,
  },

  // Logout

  logoutButton: {
    backgroundColor: "#FEE2E2",
    borderRadius: 11,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 20,
  },

  logoutButtonText: {
    color: "#B91C1C",
    fontSize: 12,
    fontWeight: "900",
  },

  // Footer

  footer: {
    alignItems: "center",
    paddingVertical: 15,
  },

  footerText: {
    fontSize: 10,
    fontWeight: "800",
  },

  footerSubtext: {
    fontSize: 9,
    marginTop: 4,
  },
});
