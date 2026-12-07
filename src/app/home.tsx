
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
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

const STUDENTS_KEY = "@my_first_mobile_app_students";
const PROFILE_PHOTO_KEY = "@my_first_mobile_app_profile_photo";
const PROFILE_NAME_KEY = "@my_first_mobile_app_profile_name";

type Student = {
  id: string;
  name: string;
  department: string;
};

type DepartmentStatistic = {
  department: string;
  count: number;
  percentage: number;
};

const DEPARTMENTS = [
  "Software Engineering",
  "Computer Science",
  "Information Technology",
  "Electrical Engineering",
  "Civil Engineering",
];

export default function HomeScreen() {
  const { user, userEmail, logout, isLoggedIn, isLoading } = useAuth();

  const { isDark, colors, isThemeLoading } = useTheme();

  const [students, setStudents] = useState<Student[]>([]);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [customName, setCustomName] = useState("");

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDashboardLoading, setIsDashboardLoading] = useState(true);
  const [photoError, setPhotoError] = useState(false);

  const displayName =
    customName.trim() ||
    user?.name ||
    userEmail?.split("@")[0] ||
    "Student";

  const nameInitial = displayName.charAt(0).toUpperCase() || "S";

  const accountEmail = userEmail || user?.email || "Welcome to the app";

  // Load Dashboard Data
  const loadDashboard = useCallback(async () => {
    try {
      const [savedStudents, savedPhoto, savedName] =
        await Promise.all([
          AsyncStorage.getItem(STUDENTS_KEY),
          AsyncStorage.getItem(PROFILE_PHOTO_KEY),
          AsyncStorage.getItem(PROFILE_NAME_KEY),
        ]);

      if (savedStudents) {
        const parsed: unknown = JSON.parse(savedStudents);

        if (Array.isArray(parsed)) {
          const validStudents = parsed.filter(
            (item): item is Student =>
              item !== null &&
              typeof item === "object" &&
              typeof item.id === "string" &&
              typeof item.name === "string" &&
              typeof item.department === "string"
          );

          setStudents(validStudents);
        } else {
          setStudents([]);
        }
      } else {
        setStudents([]);
      }

      setProfilePhoto(savedPhoto);
      setPhotoError(false);
      setCustomName(savedName || "");
    } catch (error) {
      console.error("Dashboard loading error:", error);

      Alert.alert(
        "Loading Error",
        "Unable to load dashboard information. Please try again."
      );
    } finally {
      setIsDashboardLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Reload Dashboard Whenever Screen Gets Focus
  useFocusEffect(
    useCallback(() => {
      if (isLoading) {
        return;
      }

      if (!isLoggedIn) {
        router.replace("/");
        return;
      }

      loadDashboard();
    }, [isLoading, isLoggedIn, loadDashboard])
  );

  // Pull To Refresh
  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;

    setIsRefreshing(true);
    await loadDashboard();
  }, [isRefreshing, loadDashboard]);

  // Department Statistics
  const departmentStatistics = useMemo<DepartmentStatistic[]>(() => {
    return DEPARTMENTS.map((department) => {
      const count = students.filter(
        (student) => student.department === department
      ).length;

      const percentage =
        students.length > 0
          ? (count / students.length) * 100
          : 0;

      return {
        department,
        count,
        percentage,
      };
    });
  }, [students]);

  // Navigation Functions
  const openStudents = () => {
    router.push("/students");
  };

  const openAttendance = () => {
    router.push("/attendance");
  };

  const openAttendanceReports = () => {
    router.push("/attendance-reports");
  };

  const openApiUsers = () => {
    router.push("/api-users");
  };

  const openProfile = () => {
    router.push("/profile");
  };

  const openSettings = () => {
    router.push("/settings");
  };

  const openExplore = () => {
    router.push("/explore");
  };

  const openStudentDetails = (student: Student) => {
    router.push({
      pathname: "/student-details",
      params: {
        id: student.id,
        name: student.name,
        department: student.department,
      },
    });
  };

  // Logout
  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to log out?",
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
              router.replace("/");
            } catch (error) {
              console.error("Logout error:", error);

              Alert.alert(
                "Logout Failed",
                "Unable to log out. Please try again."
              );
            }
          },
        },
      ]
    );
  };

  // Loading Screen
  if (isLoading || isThemeLoading || isDashboardLoading) {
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

  if (!isLoggedIn) {
    return null;
  }

  // Quick Actions
  const quickActions = [
    {
      title: "Students",
      subtitle: "Manage student records",
      emoji: "🎓",
      background: isDark ? "#18345A" : "#DBEAFE",
      onPress: openStudents,
    },
    {
      title: "Attendance",
      subtitle: "Track student attendance",
      emoji: "📋",
      background: isDark ? "#16483D" : "#D1FAE5",
      onPress: openAttendance,
    },
    {
      title: "Attendance Reports",
      subtitle: "View attendance statistics",
      emoji: "📊",
      background: isDark ? "#49345E" : "#F3E8FF",
      onPress: openAttendanceReports,
    },
    {
      title: "API Users",
      subtitle: "Explore API users",
      emoji: "🌐",
      background: isDark ? "#16483D" : "#D1FAE5",
      onPress: openApiUsers,
    },
    {
      title: "Profile",
      subtitle: "Manage your account",
      emoji: "👤",
      background: isDark ? "#49345E" : "#F3E8FF",
      onPress: openProfile,
    },
    {
      title: "Settings",
      subtitle: "Customize your app",
      emoji: "⚙️",
      background: isDark ? "#59401F" : "#FEF3C7",
      onPress: openSettings,
    },
    {
      title: "Explore",
      subtitle: "Discover app features",
      emoji: "🧭",
      background: isDark ? "#3B315C" : "#EDE9FE",
      onPress: openExplore,
    },
  ];

  // Latest Five Students
  const recentStudents = [...students].slice(-5).reverse();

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
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.smallTitle}>
              STUDENT MANAGEMENT
            </Text>

            <Text
              style={[
                styles.heading,
                { color: colors.heading },
              ]}
            >
              Dashboard
            </Text>

            <Text
              style={[
                styles.headerSubtitle,
                { color: colors.secondaryText },
              ]}
            >
              Your student overview
            </Text>
          </View>

          <Pressable
            style={[
              styles.logoutButton,
              {
                borderColor: colors.border,
                backgroundColor: colors.card,
              },
            ]}
            onPress={handleLogout}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.logoutText,
                { color: colors.heading },
              ]}
            >
              Logout
            </Text>
          </Pressable>
        </View>

        {/* WELCOME CARD */}
        <View style={styles.welcomeCard}>
          <View style={styles.welcomeTop}>
            <View style={styles.welcomeTextContainer}>
              <Text style={styles.welcomeLabel}>
                WELCOME BACK
              </Text>

              <Text
                style={styles.welcomeTitle}
                numberOfLines={2}
              >
                Hello, {displayName}!
              </Text>

              <Text
                style={styles.email}
                numberOfLines={1}
              >
                {accountEmail}
              </Text>
            </View>

            <Pressable
              style={styles.profilePhotoButton}
              onPress={openProfile}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
            >
              {profilePhoto && !photoError ? (
                <Image
                  source={{ uri: profilePhoto }}
                  style={styles.profilePhoto}
                  onError={() => setPhotoError(true)}
                />
              ) : (
                <View style={styles.profileInitial}>
                  <Text style={styles.profileInitialText}>
                    {nameInitial}
                  </Text>
                </View>
              )}

              <View style={styles.editPhotoBadge}>
                <Text style={styles.editPhotoText}>✎</Text>
              </View>
            </Pressable>
          </View>

          <Text style={styles.welcomeDescription}>
            Manage your student information and explore your
            application features from one place.
          </Text>

          <Pressable
            style={styles.profileLink}
            onPress={openProfile}
            accessibilityRole="button"
          >
            <Text style={styles.profileLinkText}>
              View My Profile {"→"}
            </Text>
          </Pressable>
        </View>

        {/* QUICK ACTIONS */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.heading },
            ]}
          >
            Quick Actions
          </Text>

          <Text
            style={[
              styles.sectionCaption,
              { color: colors.secondaryText },
            ]}
          >
            Access your application features
          </Text>
        </View>

        <View style={styles.quickActions}>
          {quickActions.map((action) => (
            <Pressable
              key={action.title}
              style={[
                styles.quickActionCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
              onPress={action.onPress}
              accessibilityRole="button"
              accessibilityLabel={`${action.title}: ${action.subtitle}`}
            >
              <View
                style={[
                  styles.quickActionIcon,
                  { backgroundColor: action.background },
                ]}
              >
                <Text style={styles.quickEmoji}>
                  {action.emoji}
                </Text>
              </View>

              <Text
                style={[
                  styles.quickActionTitle,
                  { color: colors.heading },
                ]}
              >
                {action.title}
              </Text>

              <Text
                style={[
                  styles.quickActionSubtitle,
                  { color: colors.secondaryText },
                ]}
              >
                {action.subtitle}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* OVERVIEW */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.heading },
            ]}
          >
            Overview
          </Text>

          <Text
            style={[
              styles.sectionCaption,
              { color: colors.secondaryText },
            ]}
          >
            Your student records summary
          </Text>
        </View>

        <View
          style={[
            styles.statsCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.statIcon,
              {
                backgroundColor: isDark
                  ? "#18345A"
                  : "#DBEAFE",
              },
            ]}
          >
            <Text style={styles.statEmoji}>🎓</Text>
          </View>

          <View style={styles.statInfo}>
            <Text
              style={[
                styles.statNumber,
                { color: colors.heading },
              ]}
            >
              {students.length}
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

          <View style={styles.statBadge}>
            <Text style={styles.statBadgeText}>
              Records
            </Text>
          </View>
        </View>

        {/* MANAGE STUDENTS */}
        <Pressable
          style={styles.manageButton}
          onPress={openStudents}
          accessibilityRole="button"
        >
          <View style={styles.manageInfo}>
            <Text style={styles.manageButtonText}>
              Manage Students
            </Text>

            <Text style={styles.manageSubtitle}>
              View, add, edit and delete student records
            </Text>
          </View>

          <Text style={styles.manageArrow}>{"→"}</Text>
        </Pressable>

        {/* ATTENDANCE SHORTCUT */}
        <Pressable
          style={styles.attendanceButton}
          onPress={openAttendance}
          accessibilityRole="button"
          accessibilityLabel="Open Attendance Management"
        >
          <View style={styles.attendanceIcon}>
            <Text style={styles.attendanceEmoji}>📋</Text>
          </View>

          <View style={styles.attendanceInfo}>
            <Text style={styles.attendanceTitle}>
              Attendance Management
            </Text>

            <Text style={styles.attendanceSubtitle}>
              Record and monitor student attendance
            </Text>
          </View>

          <Text style={styles.attendanceArrow}>{"→"}</Text>
        </Pressable>

        {/* ATTENDANCE REPORTS SHORTCUT */}
        <Pressable
          style={styles.reportsButton}
          onPress={openAttendanceReports}
          accessibilityRole="button"
          accessibilityLabel="Open Attendance Reports"
        >
          <View style={styles.reportsIcon}>
            <Text style={styles.reportsEmoji}>📊</Text>
          </View>

          <View style={styles.reportsInfo}>
            <Text style={styles.reportsTitle}>
              Attendance Reports
            </Text>

            <Text style={styles.reportsSubtitle}>
              View attendance rates and student performance
            </Text>
          </View>

          <Text style={styles.reportsArrow}>{"→"}</Text>
        </Pressable>

        {/* DEPARTMENT STATISTICS */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.heading },
            ]}
          >
            Department Statistics
          </Text>

          <Text
            style={[
              styles.sectionCaption,
              { color: colors.secondaryText },
            ]}
          >
            Student distribution by department
          </Text>
        </View>

        {departmentStatistics.map((item) => (
          <View
            key={item.department}
            style={[
              styles.departmentCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.departmentTop}>
              <Text
                style={[
                  styles.departmentName,
                  { color: colors.text },
                ]}
              >
                {item.department}
              </Text>

              <Text
                style={[
                  styles.departmentCount,
                  { color: colors.heading },
                ]}
              >
                {item.count}
              </Text>
            </View>

            <View
              style={[
                styles.progressBackground,
                {
                  backgroundColor: isDark
                    ? "#334155"
                    : "#E2E8F0",
                },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  { width: `${item.percentage}%` },
                ]}
              />
            </View>

            <Text
              style={[
                styles.percentageText,
                { color: colors.secondaryText },
              ]}
            >
              {item.percentage.toFixed(1)}% of all students
            </Text>
          </View>
        ))}

        {/* RECENT STUDENTS */}
        <View style={styles.recentHeader}>
          <View style={styles.recentTitleContainer}>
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
                styles.sectionCaption,
                { color: colors.secondaryText },
              ]}
            >
              Your latest student records
            </Text>
          </View>

          <Pressable
            onPress={openStudents}
            accessibilityRole="button"
          >
            <Text style={styles.viewAll}>
              View All {"→"}
            </Text>
          </Pressable>
        </View>

        {recentStudents.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.emptyEmoji}>📚</Text>

            <Text
              style={[
                styles.emptyText,
                { color: colors.heading },
              ]}
            >
              No Students Yet
            </Text>

            <Text
              style={[
                styles.emptySubtext,
                { color: colors.secondaryText },
              ]}
            >
              Start building your student records by adding
              your first student.
            </Text>

            <Pressable
              style={styles.emptyButton}
              onPress={openStudents}
              accessibilityRole="button"
            >
              <Text style={styles.emptyButtonText}>
                Add First Student
              </Text>
            </Pressable>
          </View>
        ) : (
          recentStudents.map((student) => (
            <Pressable
              key={student.id}
              style={[
                styles.studentCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => openStudentDetails(student)}
              accessibilityRole="button"
              accessibilityLabel={`Open ${student.name} details`}
            >
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: isDark
                      ? "#18345A"
                      : "#DBEAFE",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.avatarText,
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
                  styles.arrow,
                  { color: colors.secondaryText },
                ]}
              >
                {"›"}
              </Text>
            </Pressable>
          ))
        )}

        {/* FOOTER */}
        <View style={styles.footer}>
          <Text
            style={[
              styles.footerText,
              { color: colors.heading },
            ]}
          >
            My First Mobile App
          </Text>

          <Text
            style={[
              styles.footerSubtext,
              { color: colors.secondaryText },
            ]}
          >
            Student Management System
          </Text>
        </View>
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    fontSize: 15,
    fontWeight: "700",
    marginTop: 10,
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

  smallTitle: {
    color: "#2563EB",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },

  heading: {
    fontSize: 28,
    fontWeight: "900",
    marginTop: 4,
  },

  headerSubtitle: {
    fontSize: 12,
    marginTop: 4,
  },

  logoutButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },

  logoutText: {
    fontWeight: "800",
    fontSize: 12,
  },

  welcomeCard: {
    backgroundColor: "#1D4ED8",
    padding: 22,
    borderRadius: 20,
    marginBottom: 24,
    elevation: 4,
    shadowColor: "#1D4ED8",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
  },

  welcomeTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  welcomeTextContainer: {
    flex: 1,
    paddingRight: 10,
  },

  welcomeLabel: {
    color: "#BFDBFE",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
  },

  welcomeTitle: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "900",
    marginTop: 9,
  },

  email: {
    color: "#DBEAFE",
    fontSize: 11,
    marginTop: 7,
  },

  profilePhotoButton: {
    width: 72,
    height: 72,
    position: "relative",
  },

  profilePhoto: {
    width: 72,
    height: 72,
    borderRadius: 23,
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },

  profileInitial: {
    width: 72,
    height: 72,
    borderRadius: 23,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },

  profileInitialText: {
    color: "#1D4ED8",
    fontSize: 29,
    fontWeight: "900",
  },

  editPhotoBadge: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  editPhotoText: {
    color: "#1D4ED8",
    fontSize: 15,
    fontWeight: "900",
  },

  welcomeDescription: {
    color: "#DBEAFE",
    fontSize: 12,
    marginTop: 15,
    lineHeight: 19,
  },

  profileLink: {
    alignSelf: "flex-start",
    marginTop: 14,
    backgroundColor: "#1E40AF",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },

  profileLinkText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },

  sectionHeader: {
    marginBottom: 12,
    marginTop: 5,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "900",
  },

  sectionCaption: {
    fontSize: 11,
    marginTop: 4,
  },

  quickActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    marginBottom: 22,
  },

  quickActionCard: {
    width: "47%",
    minHeight: 145,
    padding: 15,
    borderRadius: 15,
    borderWidth: 1,
  },

  quickActionIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  quickEmoji: {
    fontSize: 22,
  },

  quickActionTitle: {
    fontSize: 14,
    fontWeight: "900",
  },

  quickActionSubtitle: {
    fontSize: 10,
    marginTop: 5,
  },

  statsCard: {
    borderRadius: 16,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    borderWidth: 1,
  },

  statIcon: {
    width: 54,
    height: 54,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 15,
  },

  statEmoji: {
    fontSize: 25,
  },

  statInfo: {
    flex: 1,
  },

  statNumber: {
    fontSize: 27,
    fontWeight: "900",
  },

  statLabel: {
    fontSize: 12,
    marginTop: 2,
  },

  statBadge: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  statBadgeText: {
    color: "#15803D",
    fontSize: 10,
    fontWeight: "800",
  },

  manageButton: {
    backgroundColor: "#2563EB",
    borderRadius: 14,
    padding: 17,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },

  manageInfo: {
    flex: 1,
  },

  manageButtonText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 14,
  },

  manageSubtitle: {
    color: "#DBEAFE",
    fontSize: 10,
    marginTop: 5,
  },

  manageArrow: {
    color: "#FFFFFF",
    fontSize: 23,
    marginLeft: 10,
  },

  // Attendance Shortcut
  attendanceButton: {
    backgroundColor: "#0F766E",
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },

  attendanceIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#CCFBF1",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  attendanceEmoji: {
    fontSize: 24,
  },

  attendanceInfo: {
    flex: 1,
  },

  attendanceTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },

  attendanceSubtitle: {
    color: "#CCFBF1",
    fontSize: 10,
    marginTop: 5,
  },

  attendanceArrow: {
    color: "#FFFFFF",
    fontSize: 24,
    marginLeft: 8,
  },

  // Attendance Reports Shortcut
  reportsButton: {
    backgroundColor: "#6D28D9",
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },

  reportsIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#EDE9FE",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  reportsEmoji: {
    fontSize: 24,
  },

  reportsInfo: {
    flex: 1,
  },

  reportsTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },

  reportsSubtitle: {
    color: "#DDD6FE",
    fontSize: 10,
    marginTop: 5,
  },

  reportsArrow: {
    color: "#FFFFFF",
    fontSize: 24,
    marginLeft: 8,
  },

  departmentCard: {
    padding: 15,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
  },

  departmentTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  departmentName: {
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
    marginRight: 10,
  },

  departmentCount: {
    fontWeight: "900",
    fontSize: 14,
  },

  progressBackground: {
    height: 7,
    borderRadius: 10,
    overflow: "hidden",
  },

  progressFill: {
    height: 7,
    backgroundColor: "#2563EB",
    borderRadius: 10,
  },

  percentageText: {
    fontSize: 10,
    marginTop: 7,
  },

  recentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
    marginBottom: 12,
  },

  recentTitleContainer: {
    flex: 1,
  },

  viewAll: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "800",
  },

  emptyCard: {
    borderRadius: 14,
    padding: 22,
    alignItems: "center",
    borderWidth: 1,
  },

  emptyEmoji: {
    fontSize: 30,
    marginBottom: 10,
  },

  emptyText: {
    fontWeight: "800",
    fontSize: 14,
  },

  emptySubtext: {
    fontSize: 11,
    marginTop: 7,
    textAlign: "center",
    lineHeight: 17,
  },

  emptyButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
    marginTop: 16,
  },

  emptyButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },

  studentCard: {
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  avatarText: {
    fontWeight: "900",
    fontSize: 17,
  },

  studentInfo: {
    flex: 1,
  },

  studentName: {
    fontWeight: "800",
    fontSize: 13,
  },

  studentDepartment: {
    fontSize: 10,
    marginTop: 4,
  },

  arrow: {
    fontSize: 25,
    marginLeft: 8,
  },

  footer: {
    alignItems: "center",
    marginTop: 25,
    marginBottom: 10,
  },

  footerText: {
    fontSize: 12,
    fontWeight: "800",
  },

  footerSubtext: {
    fontSize: 10,
    marginTop: 5,
  },
});
