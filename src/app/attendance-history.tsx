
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

type AttendanceRecord = {
  studentId: string;
  studentName: string;
  department: string;
  date: string;
  status: "Present" | "Absent";
};

type DailySummary = {
  date: string;
  records: AttendanceRecord[];
  present: number;
  absent: number;
};

function isAttendanceRecord(
  item: unknown
): item is AttendanceRecord {
  if (!item || typeof item !== "object") return false;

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

export default function AttendanceHistoryScreen() {
  const { isDark, colors, isThemeLoading } = useTheme();

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<
    "All" | "Present" | "Absent"
  >("All");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAttendance = useCallback(async () => {
    try {
      const saved = await AsyncStorage.getItem(ATTENDANCE_KEY);

      if (!saved) {
        setRecords([]);
        return;
      }

      const parsed: unknown = JSON.parse(saved);

      if (Array.isArray(parsed)) {
        setRecords(parsed.filter(isAttendanceRecord));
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
      loadAttendance();
    }, [loadAttendance])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAttendance();
  };

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records
      .filter((record) => {
        const matchesSearch =
          record.studentName.toLowerCase().includes(query) ||
          record.department.toLowerCase().includes(query) ||
          record.date.includes(query);

        const matchesStatus =
          selectedFilter === "All" ||
          record.status === selectedFilter;

        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        return b.date.localeCompare(a.date);
      });
  }, [records, search, selectedFilter]);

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

  const attendanceRate =
    records.length > 0
      ? (totalPresent / records.length) * 100
      : 0;

  const formatDate = (value: string) => {
    const [year, month, day] = value.split("-");

    if (!year || !month || !day) return value;

    return `${day}/${month}/${year}`;
  };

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
          Loading Attendance History...
        </Text>
      </SafeAreaView>
    );
  }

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

            <Text
              style={[
                styles.title,
                { color: colors.heading },
              ]}
            >
              Attendance History
            </Text>

            <Text
              style={[
                styles.subtitle,
                { color: colors.secondaryText },
              ]}
            >
              Review your saved attendance records
            </Text>
          </View>

          <Pressable
            style={[
              styles.backButton,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.back()}
          >
            <Text
              style={[
                styles.backText,
                { color: colors.heading },
              ]}
            >
              Back
            </Text>
          </Pressable>
        </View>

        {/* SUMMARY */}
        <Text
          style={[
            styles.sectionTitle,
            { color: colors.heading },
          ]}
        >
          Overall Summary
        </Text>

        <View style={styles.summaryGrid}>
          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.summaryEmoji}>📋</Text>
            <Text
              style={[
                styles.summaryNumber,
                { color: colors.heading },
              ]}
            >
              {records.length}
            </Text>
            <Text
              style={[
                styles.summaryLabel,
                { color: colors.secondaryText },
              ]}
            >
              Total Records
            </Text>
          </View>

          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.summaryEmoji}>✅</Text>
            <Text
              style={[
                styles.summaryNumber,
                { color: "#16A34A" },
              ]}
            >
              {totalPresent}
            </Text>
            <Text
              style={[
                styles.summaryLabel,
                { color: colors.secondaryText },
              ]}
            >
              Present
            </Text>
          </View>

          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.summaryEmoji}>❌</Text>
            <Text
              style={[
                styles.summaryNumber,
                { color: "#DC2626" },
              ]}
            >
              {totalAbsent}
            </Text>
            <Text
              style={[
                styles.summaryLabel,
                { color: colors.secondaryText },
              ]}
            >
              Absent
            </Text>
          </View>

          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.summaryEmoji}>📊</Text>
            <Text
              style={[
                styles.summaryNumber,
                { color: colors.primary },
              ]}
            >
              {attendanceRate.toFixed(1)}%
            </Text>
            <Text
              style={[
                styles.summaryLabel,
                { color: colors.secondaryText },
              ]}
            >
              Attendance Rate
            </Text>
          </View>
        </View>

        {/* SEARCH */}
        <Text
          style={[
            styles.sectionTitle,
            { color: colors.heading },
          ]}
        >
          Search Records
        </Text>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search student, department or date..."
          placeholderTextColor={colors.secondaryText}
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.input,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          autoCapitalize="none"
          clearButtonMode="while-editing"
        />

        {/* FILTERS */}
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
                    {
                      backgroundColor: active
                        ? colors.primary
                        : colors.card,
                      borderColor: active
                        ? colors.primary
                        : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      {
                        color: active
                          ? "#FFFFFF"
                          : colors.text,
                      },
                    ]}
                  >
                    {filter}
                  </Text>
                </Pressable>
              );
            }
          )}
        </View>

        {/* DAILY HISTORY */}
        <View style={styles.historyHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.heading },
            ]}
          >
            Daily Records
          </Text>

          <Text
            style={[
              styles.recordCount,
              { color: colors.secondaryText },
            ]}
          >
            {filteredRecords.length} records
          </Text>
        </View>

        {dailySummaries.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.emptyEmoji}>📭</Text>

            <Text
              style={[
                styles.emptyTitle,
                { color: colors.heading },
              ]}
            >
              No Attendance Records
            </Text>

            <Text
              style={[
                styles.emptyDescription,
                { color: colors.secondaryText },
              ]}
            >
              No records match your search. Save attendance
              from the Attendance Management screen first.
            </Text>

            <Pressable
              style={styles.emptyButton}
              onPress={() => router.push("/attendance")}
            >
              <Text style={styles.emptyButtonText}>
                Open Attendance
              </Text>
            </Pressable>
          </View>
        ) : (
          dailySummaries.map((day) => (
            <View
              key={day.date}
              style={[
                styles.dayCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.dayHeader}>
                <View style={styles.dayTitleContainer}>
                  <Text style={styles.calendarEmoji}>📅</Text>

                  <View>
                    <Text
                      style={[
                        styles.dayTitle,
                        { color: colors.heading },
                      ]}
                    >
                      {formatDate(day.date)}
                    </Text>

                    <Text
                      style={[
                        styles.daySubtitle,
                        { color: colors.secondaryText },
                      ]}
                    >
                      {day.records.length} attendance records
                    </Text>
                  </View>
                </View>

                <View style={styles.dayStats}>
                  <Text style={styles.presentCount}>
                    P: {day.present}
                  </Text>

                  <Text style={styles.absentCount}>
                    A: {day.absent}
                  </Text>
                </View>
              </View>

              {day.records.map((record, index) => (
                <View
                  key={`${record.studentId}-${record.date}-${index}`}
                  style={[
                    styles.recordRow,
                    {
                      borderTopColor: colors.border,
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
                        styles.avatarText,
                        {
                          color: isDark
                            ? "#93C5FD"
                            : "#1D4ED8",
                        },
                      ]}
                    >
                      {record.studentName
                        .charAt(0)
                        .toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.recordInfo}>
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
                        styles.department,
                        { color: colors.secondaryText },
                      ]}
                      numberOfLines={1}
                    >
                      {record.department}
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
              ))}
            </View>
          ))
        )}

        <View style={styles.footer}>
          <Text
            style={[
              styles.footerText,
              { color: colors.secondaryText },
            ]}
          >
            Attendance Management System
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
    paddingBottom: 30,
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
    color: "#2563EB",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },

  title: {
    fontSize: 24,
    fontWeight: "900",
    marginTop: 6,
  },

  subtitle: {
    fontSize: 11,
    marginTop: 5,
  },

  backButton: {
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 10,
    marginLeft: 8,
  },

  backText: {
    fontSize: 12,
    fontWeight: "800",
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 12,
  },

  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 24,
    rowGap: 10,
  },

  summaryCard: {
    width: "48%",
    borderWidth: 1,
    borderRadius: 14,
    padding: 15,
  },

  summaryEmoji: {
    fontSize: 20,
    marginBottom: 8,
  },

  summaryNumber: {
    fontSize: 23,
    fontWeight: "900",
  },

  summaryLabel: {
    fontSize: 10,
    marginTop: 4,
  },

  searchInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 12,
    marginBottom: 14,
  },

  filterRow: {
    flexDirection: "row",
    gap: 9,
    marginBottom: 24,
  },

  filterButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
  },

  filterText: {
    fontSize: 11,
    fontWeight: "800",
  },

  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  recordCount: {
    fontSize: 10,
    marginBottom: 12,
  },

  dayCard: {
    borderWidth: 1,
    borderRadius: 15,
    padding: 14,
    marginBottom: 13,
  },

  dayHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  dayTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },

  calendarEmoji: {
    fontSize: 23,
    marginRight: 10,
  },

  dayTitle: {
    fontSize: 14,
    fontWeight: "900",
  },

  daySubtitle: {
    fontSize: 10,
    marginTop: 4,
  },

  dayStats: {
    alignItems: "flex-end",
  },

  presentCount: {
    color: "#16A34A",
    fontSize: 11,
    fontWeight: "900",
  },

  absentCount: {
    color: "#DC2626",
    fontSize: 11,
    fontWeight: "900",
    marginTop: 4,
  },

  recordRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderTopWidth: 1,
  },

  studentAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  avatarText: {
    fontSize: 15,
    fontWeight: "900",
  },

  recordInfo: {
    flex: 1,
    paddingRight: 5,
  },

  studentName: {
    fontSize: 12,
    fontWeight: "800",
  },

  department: {
    fontSize: 9,
    marginTop: 4,
  },

  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },

  statusText: {
    fontSize: 9,
    fontWeight: "900",
  },

  emptyCard: {
    borderWidth: 1,
    borderRadius: 15,
    padding: 24,
    alignItems: "center",
  },

  emptyEmoji: {
    fontSize: 35,
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: "900",
  },

  emptyDescription: {
    textAlign: "center",
    fontSize: 11,
    lineHeight: 18,
    marginTop: 8,
  },

  emptyButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 16,
  },

  emptyButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },

  footer: {
    alignItems: "center",
    marginTop: 20,
  },

  footerText: {
    fontSize: 10,
  },
});
