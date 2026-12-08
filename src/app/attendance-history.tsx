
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
  TextInput,
  RefreshControl,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import AppBottomTabs from "../components/app-bottom-tabs";
import { useTheme } from "../context/ThemeContext";

const ATTENDANCE_KEY = "@my_first_mobile_app_attendance";

type AttendanceStatus = "Present" | "Absent";

type AttendanceRecord = {
  studentId: string;
  studentName: string;
  department: string;
  date: string;
  status: AttendanceStatus;
};

type DailySummary = {
  date: string;
  records: AttendanceRecord[];
  present: number;
  absent: number;
};

type StatusFilter = "All" | AttendanceStatus;

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);

  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

function isAttendanceRecord(
  item: unknown
): item is AttendanceRecord {
  if (!item || typeof item !== "object") return false;

  const record = item as Record<string, unknown>;

  return (
    (typeof record.studentId === "string" ||
      typeof record.studentId === "number") &&
    typeof record.studentName === "string" &&
    typeof record.department === "string" &&
    typeof record.date === "string" &&
    isValidDate(record.date) &&
    (record.status === "Present" ||
      record.status === "Absent")
  );
}

function formatDate(value: string): string {
  if (!isValidDate(value)) return value;

  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export default function AttendanceHistoryScreen() {
  const { isDark, colors, isThemeLoading } = useTheme();

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] =
    useState<StatusFilter>("All");

  const [selectedDepartment, setSelectedDepartment] =
    useState("All");

  const [dateFilter, setDateFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const styles = useMemo(
    () => createStyles(colors, isDark),
    [colors, isDark]
  );

  const loadAttendance = useCallback(async () => {
    try {
      const saved = await AsyncStorage.getItem(ATTENDANCE_KEY);

      if (!saved) {
        setRecords([]);
        return;
      }

      const parsed: unknown = JSON.parse(saved);

      if (Array.isArray(parsed)) {
        const validRecords = parsed
          .filter(isAttendanceRecord)
          .map((record) => ({
            ...record,
            studentId: String(record.studentId),
          }));

        setRecords(validRecords);
      } else {
        setRecords([]);
      }
    } catch (error) {
      console.error("Attendance history loading error:", error);
      setRecords([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadAttendance();
    }, [loadAttendance])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAttendance();
  };

  const departments = useMemo(() => {
    const values = Array.from(
      new Set(
        records
          .map((record) => record.department.trim())
          .filter(Boolean)
      )
    ).sort();

    return ["All", ...values];
  }, [records]);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records
      .filter((record) => {
        const matchesSearch =
          !query ||
          record.studentName.toLowerCase().includes(query) ||
          record.studentId.toLowerCase().includes(query) ||
          record.department.toLowerCase().includes(query) ||
          record.date.includes(query) ||
          formatDate(record.date).includes(query);

        const matchesStatus =
          selectedFilter === "All" ||
          record.status === selectedFilter;

        const matchesDepartment =
          selectedDepartment === "All" ||
          record.department === selectedDepartment;

        const matchesDate =
          !dateFilter.trim() ||
          record.date.includes(dateFilter.trim());

        return (
          matchesSearch &&
          matchesStatus &&
          matchesDepartment &&
          matchesDate
        );
      })
      .sort((a, b) => {
        const dateComparison = b.date.localeCompare(a.date);

        if (dateComparison !== 0) return dateComparison;

        return a.studentName.localeCompare(b.studentName);
      });
  }, [
    records,
    search,
    selectedFilter,
    selectedDepartment,
    dateFilter,
  ]);

  const dailySummaries = useMemo<DailySummary[]>(() => {
    const grouped = new Map<string, AttendanceRecord[]>();

    filteredRecords.forEach((record) => {
      const existing = grouped.get(record.date) || [];
      existing.push(record);
      grouped.set(record.date, existing);
    });

    return Array.from(grouped.entries())
      .map(([date, dailyRecords]) => ({
        date,
        records: dailyRecords,
        present: dailyRecords.filter(
          (record) => record.status === "Present"
        ).length,
        absent: dailyRecords.filter(
          (record) => record.status === "Absent"
        ).length,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredRecords]);

  const totalPresent = records.filter(
    (record) => record.status === "Present"
  ).length;

  const totalAbsent = records.filter(
    (record) => record.status === "Absent"
  ).length;

  const totalRecords = records.length;

  const attendanceRate =
    totalRecords > 0
      ? (totalPresent / totalRecords) * 100
      : 0;

  const filteredPresent = filteredRecords.filter(
    (record) => record.status === "Present"
  ).length;

  const filteredAbsent = filteredRecords.filter(
    (record) => record.status === "Absent"
  ).length;

  const resetFilters = () => {
    setSearch("");
    setSelectedFilter("All");
    setSelectedDepartment("All");
    setDateFilter("");
  };

  if (isThemeLoading || loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
        />

        <ActivityIndicator
          size="large"
          color={colors.primary}
        />

        <Text style={styles.loadingText}>
          Loading Attendance History...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>
              ATTENDANCE MANAGEMENT
            </Text>

            <Text style={styles.title}>
              Attendance History
            </Text>

            <Text style={styles.subtitle}>
              Review and analyze saved attendance records.
            </Text>
          </View>

          <Pressable
            style={styles.backButton}
            onPress={() => router.push("/attendance")}
          >
            <Text style={styles.backText}>â† Back</Text>
          </Pressable>
        </View>

        {/* OVERALL SUMMARY */}
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>
            Overall Summary
          </Text>
          <Text style={styles.sectionCaption}>
            All saved records
          </Text>
        </View>

        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <Text style={styles.summaryLabel}>
                Total Records
              </Text>
              <Text style={styles.summaryIcon}>â–¤</Text>
            </View>
            <Text style={styles.summaryNumber}>
              {totalRecords}
            </Text>
            <Text style={styles.summaryDescription}>
              Attendance entries
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <Text style={styles.summaryLabel}>Present</Text>
              <Text style={styles.summaryIcon}>âœ“</Text>
            </View>
            <Text style={[styles.summaryNumber, styles.presentText]}>
              {totalPresent}
            </Text>
            <Text style={styles.summaryDescription}>
              Present entries
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <Text style={styles.summaryLabel}>Absent</Text>
              <Text style={styles.summaryIcon}>Ã—</Text>
            </View>
            <Text style={[styles.summaryNumber, styles.absentText]}>
              {totalAbsent}
            </Text>
            <Text style={styles.summaryDescription}>
              Absent entries
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <Text style={styles.summaryLabel}>
                Attendance Rate
              </Text>
              <Text style={styles.summaryIcon}>%</Text>
            </View>
            <Text style={[styles.summaryNumber, styles.rateText]}>
              {attendanceRate.toFixed(1)}%
            </Text>
            <Text style={styles.summaryDescription}>
              Overall rate
            </Text>
          </View>
        </View>

        {/* PROGRESS */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.sectionTitle}>
              Overall Performance
            </Text>
            <Text style={styles.progressValue}>
              {attendanceRate.toFixed(1)}%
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
              Present: {totalPresent}
            </Text>
            <Text style={styles.legendText}>
              Absent: {totalAbsent}
            </Text>
          </View>
        </View>

        {/* SEARCH */}
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>
            Search and Filter
          </Text>
          <Pressable onPress={resetFilters}>
            <Text style={styles.resetText}>Reset</Text>
          </Pressable>
        </View>

        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>âŒ•</Text>

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, ID, department or date..."
            placeholderTextColor={colors.secondaryText}
            style={styles.searchInput}
            autoCapitalize="none"
          />

          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Text style={styles.clearButton}>Ã—</Text>
            </Pressable>
          )}
        </View>

        {/* DATE FILTER */}
        <Text style={styles.filterLabel}>
          Filter by Date
        </Text>

        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>â–¦</Text>
          <TextInput
            value={dateFilter}
            onChangeText={setDateFilter}
            placeholder="YYYY-MM-DD (optional)"
            placeholderTextColor={colors.secondaryText}
            style={styles.searchInput}
            autoCapitalize="none"
          />

          {dateFilter.length > 0 && (
            <Pressable onPress={() => setDateFilter("")}>
              <Text style={styles.clearButton}>Ã—</Text>
            </Pressable>
          )}
        </View>

        {/* STATUS FILTER */}
        <Text style={styles.filterLabel}>
          Filter by Status
        </Text>

        <View style={styles.filterRow}>
          {(["All", "Present", "Absent"] as const).map(
            (filter) => {
              const active = selectedFilter === filter;

              return (
                <Pressable
                  key={filter}
                  onPress={() => setSelectedFilter(filter)}
                  style={[
                    styles.filterButton,
                    active && styles.activeFilterButton,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      active && styles.activeFilterText,
                    ]}
                  >
                    {filter}
                  </Text>
                </Pressable>
              );
            }
          )}
        </View>

        {/* DEPARTMENT FILTER */}
        <Text style={styles.filterLabel}>
          Filter by Department
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.departmentFilters}
        >
          {departments.map((department) => {
            const active = selectedDepartment === department;

            return (
              <Pressable
                key={department}
                onPress={() => setSelectedDepartment(department)}
                style={[
                  styles.departmentChip,
                  active && styles.activeDepartmentChip,
                ]}
              >
                <Text
                  style={[
                    styles.departmentChipText,
                    active && styles.activeDepartmentText,
                  ]}
                >
                  {department}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* FILTERED RESULTS */}
        <View style={styles.resultsCard}>
          <View style={styles.resultsHeader}>
            <View>
              <Text style={styles.sectionTitle}>
                Filtered Results
              </Text>
              <Text style={styles.resultsCaption}>
                {filteredRecords.length} matching records
              </Text>
            </View>

            <View style={styles.resultsBadge}>
              <Text style={styles.resultsBadgeText}>
                {filteredRecords.length}
              </Text>
            </View>
          </View>

          <View style={styles.resultsStats}>
            <View style={styles.resultStat}>
              <Text style={styles.resultStatValue}>
                {filteredPresent}
              </Text>
              <Text style={styles.resultStatLabel}>
                Present
              </Text>
            </View>

            <View style={styles.resultDivider} />

            <View style={styles.resultStat}>
              <Text style={[styles.resultStatValue, styles.absentText]}>
                {filteredAbsent}
              </Text>
              <Text style={styles.resultStatLabel}>
                Absent
              </Text>
            </View>
          </View>
        </View>

        {/* DAILY RECORDS */}
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>
            Daily Attendance Records
          </Text>
          <Text style={styles.sectionCaption}>
            {dailySummaries.length} days
          </Text>
        </View>

        {dailySummaries.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>â–¤</Text>

            <Text style={styles.emptyTitle}>
              No Attendance Records
            </Text>

            <Text style={styles.emptyDescription}>
              No records match your selected filters. Try
              changing the search or filter settings.
            </Text>

            <Pressable
              style={styles.emptyButton}
              onPress={() => {
                resetFilters();
              }}
            >
              <Text style={styles.emptyButtonText}>
                Clear Filters
              </Text>
            </Pressable>

            <Pressable
              style={styles.openAttendanceButton}
              onPress={() => router.push("/attendance")}
            >
              <Text style={styles.openAttendanceText}>
                Open Attendance
              </Text>
            </Pressable>
          </View>
        ) : (
          dailySummaries.map((day) => (
            <View key={day.date} style={styles.dayCard}>
              <View style={styles.dayHeader}>
                <View style={styles.dayTitleContainer}>
                  <View style={styles.dateIcon}>
                    <Text style={styles.dateIconText}>â–¦</Text>
                  </View>

                  <View>
                    <Text style={styles.dayTitle}>
                      {formatDate(day.date)}
                    </Text>
                    <Text style={styles.daySubtitle}>
                      {day.records.length} attendance records
                    </Text>
                  </View>
                </View>

                <View style={styles.dayStats}>
                  <Text style={styles.dayPresent}>
                    P: {day.present}
                  </Text>
                  <Text style={styles.dayAbsent}>
                    A: {day.absent}
                  </Text>
                </View>
              </View>

              <View style={styles.dayProgressTrack}>
                <View
                  style={[
                    styles.dayProgressFill,
                    {
                      width: `${
                        day.records.length > 0
                          ? (day.present / day.records.length) * 100
                          : 0
                      }%`,
                    },
                  ]}
                />
              </View>

              {day.records.map((record, index) => (
                <View
                  key={`${record.studentId}-${record.date}-${index}`}
                  style={[
                    styles.recordRow,
                    index === 0 && styles.firstRecordRow,
                  ]}
                >
                  <View style={styles.studentAvatar}>
                    <Text style={styles.avatarText}>
                      {getInitials(record.studentName)}
                    </Text>
                  </View>

                  <View style={styles.recordInfo}>
                    <Text
                      style={styles.studentName}
                      numberOfLines={1}
                    >
                      {record.studentName}
                    </Text>

                    <Text style={styles.studentMeta}>
                      ID: {record.studentId}
                    </Text>

                    <Text
                      style={styles.departmentText}
                      numberOfLines={1}
                    >
                      {record.department}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      record.status === "Present"
                        ? styles.presentBadge
                        : styles.absentBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        record.status === "Present"
                          ? styles.presentStatusText
                          : styles.absentStatusText,
                      ]}
                    >
                      {record.status}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ))
        )}

        {/* FOOTER NAVIGATION */}
        <View style={styles.footerNavigation}>
          <Pressable
            style={styles.footerButton}
            onPress={() => router.push("/attendance")}
          >
            <Text style={styles.footerButtonText}>
              â† Take Attendance
            </Text>
          </Pressable>

          <Pressable
            style={styles.footerButton}
            onPress={() => router.push("/attendance-reports")}
          >
            <Text style={styles.footerButtonText}>
              View Reports â†’
            </Text>
          </Pressable>
        </View>

        <Text style={styles.footerText}>
          Attendance Management System
        </Text>
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

function createStyles(colors: any, isDark: boolean) {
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
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
      marginTop: 12,
    },
    content: {
      paddingHorizontal: 18,
      paddingTop: 18,
      paddingBottom: 32,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 24,
    },
    headerText: {
      flex: 1,
    },
    eyebrow: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 1.2,
    },
    title: {
      color: colors.heading,
      fontSize: 25,
      fontWeight: "900",
      marginTop: 6,
    },
    subtitle: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 5,
    },
    backButton: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginLeft: 8,
    },
    backText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
    },
    sectionHeading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
      marginTop: 5,
    },
    sectionTitle: {
      color: colors.heading,
      fontSize: 15,
      fontWeight: "900",
    },
    sectionCaption: {
      color: colors.secondaryText,
      fontSize: 10,
    },
    summaryGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      marginBottom: 17,
    },
    summaryCard: {
      width: "48%",
      flexGrow: 1,
      minHeight: 112,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 14,
    },
    summaryTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    summaryLabel: {
      color: colors.secondaryText,
      fontSize: 11,
      fontWeight: "700",
    },
    summaryIcon: {
      color: colors.primary,
      fontSize: 19,
      fontWeight: "900",
    },
    summaryNumber: {
      color: colors.heading,
      fontSize: 25,
      fontWeight: "900",
      marginTop: 10,
    },
    summaryDescription: {
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 3,
    },
    presentText: {
      color: "#16A36A",
    },
    absentText: {
      color: "#E05252",
    },
    rateText: {
      color: colors.primary,
    },
    progressCard: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 16,
      padding: 16,
      marginBottom: 24,
    },
    progressHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    progressValue: {
      color: colors.primary,
      fontSize: 17,
      fontWeight: "900",
    },
    progressTrack: {
      height: 9,
      borderRadius: 20,
      backgroundColor: colors.input,
      overflow: "hidden",
      marginTop: 15,
    },
    progressFill: {
      height: "100%",
      backgroundColor: colors.primary,
      borderRadius: 20,
    },
    progressLegend: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 9,
    },
    legendText: {
      color: colors.secondaryText,
      fontSize: 10,
      fontWeight: "600",
    },
    resetText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: "800",
    },
    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      marginBottom: 14,
    },
    searchIcon: {
      color: colors.secondaryText,
      fontSize: 22,
      marginRight: 9,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: 12,
      paddingVertical: 13,
    },
    clearButton: {
      color: colors.secondaryText,
      fontSize: 22,
      paddingHorizontal: 5,
    },
    filterLabel: {
      color: colors.heading,
      fontSize: 11,
      fontWeight: "800",
      marginBottom: 9,
    },
    filterRow: {
      flexDirection: "row",
      gap: 9,
      marginBottom: 16,
    },
    filterButton: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 11,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    activeFilterButton: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
    },
    activeFilterText: {
      color: "#FFFFFF",
    },
    departmentFilters: {
      gap: 8,
      paddingBottom: 20,
    },
    departmentChip: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      paddingHorizontal: 13,
      paddingVertical: 9,
    },
    activeDepartmentChip: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    departmentChipText: {
      color: colors.secondaryText,
      fontSize: 10,
      fontWeight: "700",
    },
    activeDepartmentText: {
      color: "#FFFFFF",
    },
    resultsCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 15,
      padding: 15,
      marginBottom: 24,
    },
    resultsHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    resultsCaption: {
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 5,
    },
    resultsBadge: {
      backgroundColor: colors.input,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    resultsBadgeText: {
      color: colors.primary,
      fontWeight: "900",
      fontSize: 12,
    },
    resultsStats: {
      flexDirection: "row",
      marginTop: 17,
      alignItems: "center",
    },
    resultStat: {
      flex: 1,
    },
    resultStatValue: {
      color: "#16A36A",
      fontSize: 21,
      fontWeight: "900",
    },
    resultStatLabel: {
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 3,
    },
    resultDivider: {
      width: 1,
      height: 35,
      backgroundColor: colors.border,
      marginHorizontal: 16,
    },
    dayCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 14,
      marginBottom: 13,
    },
    dayHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 13,
    },
    dayTitleContainer: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
    },
    dateIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.input,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    dateIconText: {
      color: colors.primary,
      fontSize: 21,
      fontWeight: "900",
    },
    dayTitle: {
      color: colors.heading,
      fontSize: 14,
      fontWeight: "900",
    },
    daySubtitle: {
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 4,
    },
    dayStats: {
      alignItems: "flex-end",
    },
    dayPresent: {
      color: "#16A36A",
      fontSize: 11,
      fontWeight: "900",
    },
    dayAbsent: {
      color: "#E05252",
      fontSize: 11,
      fontWeight: "900",
      marginTop: 4,
    },
    dayProgressTrack: {
      height: 5,
      borderRadius: 20,
      backgroundColor: colors.input,
      overflow: "hidden",
      marginBottom: 5,
    },
    dayProgressFill: {
      height: "100%",
      borderRadius: 20,
      backgroundColor: "#16A36A",
    },
    recordRow: {
      flexDirection: "row",
      alignItems: "center",
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingVertical: 12,
    },
    firstRecordRow: {
      marginTop: 7,
    },
    studentAvatar: {
      width: 39,
      height: 39,
      borderRadius: 13,
      backgroundColor: colors.input,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    avatarText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: "900",
    },
    recordInfo: {
      flex: 1,
      minWidth: 0,
      paddingRight: 7,
    },
    studentName: {
      color: colors.heading,
      fontSize: 12,
      fontWeight: "800",
    },
    studentMeta: {
      color: colors.secondaryText,
      fontSize: 9,
      marginTop: 3,
    },
    departmentText: {
      color: colors.secondaryText,
      fontSize: 9,
      marginTop: 3,
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 20,
    },
    presentBadge: {
      backgroundColor: isDark ? "#14532D" : "#DCFCE7",
    },
    absentBadge: {
      backgroundColor: isDark ? "#7F1D1D" : "#FEE2E2",
    },
    statusText: {
      fontSize: 9,
      fontWeight: "900",
    },
    presentStatusText: {
      color: isDark ? "#86EFAC" : "#15803D",
    },
    absentStatusText: {
      color: isDark ? "#FCA5A5" : "#B91C1C",
    },
    emptyCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      alignItems: "center",
      padding: 25,
    },
    emptyIcon: {
      color: colors.primary,
      fontSize: 36,
      marginBottom: 12,
    },
    emptyTitle: {
      color: colors.heading,
      fontSize: 16,
      fontWeight: "900",
    },
    emptyDescription: {
      color: colors.secondaryText,
      fontSize: 11,
      textAlign: "center",
      lineHeight: 18,
      marginTop: 8,
    },
    emptyButton: {
      backgroundColor: colors.input,
      borderRadius: 10,
      paddingHorizontal: 17,
      paddingVertical: 11,
      marginTop: 16,
    },
    emptyButtonText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: "900",
    },
    openAttendanceButton: {
      paddingVertical: 12,
    },
    openAttendanceText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: "800",
    },
    footerNavigation: {
      flexDirection: "row",
      gap: 10,
      marginTop: 15,
    },
    footerButton: {
      flex: 1,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      alignItems: "center",
      paddingVertical: 13,
    },
    footerButtonText: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: "800",
    },
    footerText: {
      color: colors.secondaryText,
      fontSize: 10,
      textAlign: "center",
      marginTop: 22,
    },
  });
}

