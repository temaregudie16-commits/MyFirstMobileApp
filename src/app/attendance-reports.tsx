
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
  RefreshControl,
  Alert,
  TextInput,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Print from "expo-print";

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

type StudentReport = {
  studentId: string;
  studentName: string;
  department: string;
  present: number;
  absent: number;
  total: number;
  percentage: number;
};

type DailyReport = {
  date: string;
  present: number;
  absent: number;
  total: number;
};

type FilterType = "All" | "Present" | "Absent";

function isValidDate(value: string): boolean {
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

function isAttendanceRecord(
  value: unknown
): value is AttendanceRecord {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;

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

function formatDate(date: string): string {
  if (!isValidDate(date)) {
    return date;
  }

  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function escapeCSV(value: string): string {
  let safeValue = value;

  // Prevent spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(safeValue)) {
    safeValue = "'" + safeValue;
  }

  return `"${safeValue.replace(/"/g, '""')}"`;
}

function escapeHTML(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

function createCSV(records: AttendanceRecord[]): string {
  const header = [
    "Student ID",
    "Student Name",
    "Department",
    "Attendance Date",
    "Status",
  ];

  const rows = records.map((record) => [
    record.studentId,
    record.studentName,
    record.department,
    record.date,
    record.status,
  ]);

  return (
    "\uFEFF" +
    [header, ...rows]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\r\n")
  );
}

function getTodayDate(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function AttendanceReportsScreen() {
  const { colors, isDark } = useTheme();

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [exportingCSV, setExportingCSV] = useState(false);
  const [exportingPDF, setExportingPDF] = useState(false);

  const [selectedFilter, setSelectedFilter] =
    useState<FilterType>("All");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDepartment, setSelectedDepartment] =
    useState("All");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [dateFilterEnabled, setDateFilterEnabled] = useState(false);

  const styles = useMemo(
    () => createStyles(colors, isDark),
    [colors, isDark]
  );

  // LOAD ATTENDANCE RECORDS
  const loadReports = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(ATTENDANCE_KEY);

      if (!stored) {
        setRecords([]);
        return;
      }

      const parsed: unknown = JSON.parse(stored);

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
      console.error("Failed to load attendance reports:", error);

      setRecords([]);

      Alert.alert(
        "Loading Error",
        "Unable to load attendance records."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // RELOAD WHEN SCREEN GETS FOCUS
  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadReports();
    }, [loadReports])
  );

  // DEPARTMENT OPTIONS
  const departments = useMemo(() => {
    const values = Array.from(
      new Set(
        records
          .map((record) => record.department.trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));

    return ["All", ...values];
  }, [records]);

  // FILTER RECORDS
  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return records
      .filter((record) => {
        const matchesSearch =
          !query ||
          record.studentName.toLowerCase().includes(query) ||
          record.studentId.toLowerCase().includes(query) ||
          record.department.toLowerCase().includes(query);

        const matchesStatus =
          selectedFilter === "All" ||
          record.status === selectedFilter;

        const matchesDepartment =
          selectedDepartment === "All" ||
          record.department === selectedDepartment;

        let matchesDate = true;

        if (dateFilterEnabled) {
          if (startDate && !isValidDate(startDate)) {
            matchesDate = false;
          }

          if (endDate && !isValidDate(endDate)) {
            matchesDate = false;
          }

          if (
            startDate &&
            isValidDate(startDate) &&
            record.date < startDate
          ) {
            matchesDate = false;
          }

          if (
            endDate &&
            isValidDate(endDate) &&
            record.date > endDate
          ) {
            matchesDate = false;
          }

          if (
            startDate &&
            endDate &&
            isValidDate(startDate) &&
            isValidDate(endDate) &&
            startDate > endDate
          ) {
            matchesDate = false;
          }
        }

        return (
          matchesSearch &&
          matchesStatus &&
          matchesDepartment &&
          matchesDate
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    records,
    searchQuery,
    selectedFilter,
    selectedDepartment,
    startDate,
    endDate,
    dateFilterEnabled,
  ]);

  // OVERALL STATISTICS
  const statistics = useMemo(() => {
    const present = filteredRecords.filter(
      (record) => record.status === "Present"
    ).length;

    const absent = filteredRecords.filter(
      (record) => record.status === "Absent"
    ).length;

    const total = filteredRecords.length;

    const percentage =
      total > 0
        ? Math.round((present / total) * 100)
        : 0;

    return {
      total,
      present,
      absent,
      percentage,
    };
  }, [filteredRecords]);

  // STUDENT PERFORMANCE
  const studentReports = useMemo(() => {
    const grouped = new Map<string, StudentReport>();

    filteredRecords.forEach((record) => {
      const existing = grouped.get(record.studentId);

      if (existing) {
        existing.total += 1;

        if (record.status === "Present") {
          existing.present += 1;
        } else {
          existing.absent += 1;
        }
      } else {
        grouped.set(record.studentId, {
          studentId: record.studentId,
          studentName: record.studentName,
          department: record.department,
          present: record.status === "Present" ? 1 : 0,
          absent: record.status === "Absent" ? 1 : 0,
          total: 1,
          percentage: 0,
        });
      }
    });

    return Array.from(grouped.values())
      .map((student) => ({
        ...student,
        percentage:
          student.total > 0
            ? Math.round(
                (student.present / student.total) * 100
              )
            : 0,
      }))
      .sort((a, b) => b.percentage - a.percentage);
  }, [filteredRecords]);

  // TOP AND LOWEST PERFORMERS
  const topStudents = useMemo(
    () => studentReports.slice(0, 3),
    [studentReports]
  );

  const lowestStudents = useMemo(
    () => [...studentReports].reverse().slice(0, 3),
    [studentReports]
  );

  // DAILY REPORTS
  const dailyReports = useMemo(() => {
    const grouped = new Map<string, DailyReport>();

    filteredRecords.forEach((record) => {
      const existing = grouped.get(record.date);

      if (existing) {
        existing.total += 1;

        if (record.status === "Present") {
          existing.present += 1;
        } else {
          existing.absent += 1;
        }
      } else {
        grouped.set(record.date, {
          date: record.date,
          present: record.status === "Present" ? 1 : 0,
          absent: record.status === "Absent" ? 1 : 0,
          total: 1,
        });
      }
    });

    return Array.from(grouped.values()).sort(
      (a, b) => b.date.localeCompare(a.date)
    );
  }, [filteredRecords]);

  // REFRESH
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadReports();
  }, [loadReports]);

  // RESET FILTERS
  const resetFilters = () => {
    setSearchQuery("");
    setSelectedFilter("All");
    setSelectedDepartment("All");
    setStartDate("");
    setEndDate("");
    setDateFilterEnabled(false);
  };

  // EXPORT CSV
  const exportToCSV = async () => {
    if (exportingCSV || exportingPDF) {
      return;
    }

    if (filteredRecords.length === 0) {
      Alert.alert(
        "No Attendance Data",
        "There are no matching attendance records to export."
      );
      return;
    }

    try {
      setExportingCSV(true);

      const csvContent = createCSV(filteredRecords);
      const directory = FileSystem.documentDirectory;

      if (!directory) {
        throw new Error("Document directory is unavailable.");
      }

      const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

      const fileName = `attendance-report-${timestamp}.csv`;
      const fileUri = `${directory}${fileName}`;

      await FileSystem.writeAsStringAsync(
        fileUri,
        csvContent,
        {
          encoding: FileSystem.EncodingType.UTF8,
        }
      );

      const sharingAvailable = await Sharing.isAvailableAsync();

      if (!sharingAvailable) {
        Alert.alert(
          "Sharing Unavailable",
          "CSV file was created, but sharing is unavailable on this device."
        );
        return;
      }

      await Sharing.shareAsync(fileUri, {
        mimeType: "text/csv",
        dialogTitle: "Share Attendance CSV",
        UTI: "public.comma-separated-values-text",
      });
    } catch (error) {
      console.error("CSV Export Error:", error);

      Alert.alert(
        "Export Failed",
        "Unable to export the CSV report. Please try again."
      );
    } finally {
      setExportingCSV(false);
    }
  };

  // EXPORT PDF
  const exportToPDF = async () => {
    if (exportingCSV || exportingPDF) {
      return;
    }

    if (filteredRecords.length === 0) {
      Alert.alert(
        "No Attendance Data",
        "There are no matching attendance records to export."
      );
      return;
    }

    try {
      setExportingPDF(true);

      const tableRows = filteredRecords
        .map((record) => {
          const statusColor =
            record.status === "Present" ? "#15803D" : "#DC2626";

          return `
            <tr>
              <td>${escapeHTML(record.studentId)}</td>
              <td>${escapeHTML(record.studentName)}</td>
              <td>${escapeHTML(record.department)}</td>
              <td>${escapeHTML(formatDate(record.date))}</td>
              <td style="color:${statusColor};font-weight:bold;">
                ${escapeHTML(record.status)}
              </td>
            </tr>
          `;
        })
        .join("");

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />

            <style>
              body {
                font-family: Arial, sans-serif;
                padding: 24px;
                color: #1F2937;
              }

              h1 {
                color: #2057B4;
                text-align: center;
              }

              .subtitle {
                text-align: center;
                color: #6B7280;
                margin-bottom: 25px;
              }

              .summary {
                background: #EFF6FF;
                border: 1px solid #BFDBFE;
                border-radius: 8px;
                padding: 14px;
                margin-bottom: 20px;
                line-height: 1.8;
              }

              table {
                width: 100%;
                border-collapse: collapse;
                font-size: 10px;
              }

              th, td {
                border: 1px solid #D1D5DB;
                padding: 8px 5px;
                text-align: left;
                word-break: break-word;
              }

              th {
                background: #2057B4;
                color: white;
              }

              tr:nth-child(even) {
                background: #F3F4F6;
              }

              .footer {
                margin-top: 25px;
                text-align: center;
                color: #6B7280;
                font-size: 10px;
              }

              @page {
                size: A4 landscape;
                margin: 15mm;
              }
            </style>
          </head>

          <body>
            <h1>Attendance Report</h1>

            <p class="subtitle">
              Student Attendance Management System
            </p>

            <div class="summary">
              <strong>Filtered Report Summary</strong><br />
              Total Records: ${statistics.total}<br />
              Present: ${statistics.present}<br />
              Absent: ${statistics.absent}<br />
              Attendance Rate: ${statistics.percentage}%<br />
              Students: ${studentReports.length}<br />
              Generated: ${escapeHTML(new Date().toLocaleString())}
            </div>

            <table>
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Student Name</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                ${tableRows}
              </tbody>
            </table>

            <div class="footer">
              Generated by Student Attendance Management System
            </div>
          </body>
        </html>
      `;

      const result = await Print.printToFileAsync({
        html,
        width: 842,
        height: 595,
      });

      const sharingAvailable = await Sharing.isAvailableAsync();

      if (!sharingAvailable) {
        Alert.alert(
          "Sharing Unavailable",
          `PDF was created at ${result.uri}, but sharing is unavailable on this device.`
        );
        return;
      }

      await Sharing.shareAsync(result.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Share Attendance PDF",
        UTI: "com.adobe.pdf",
      });
    } catch (error) {
      console.error("PDF Export Error:", error);

      Alert.alert(
        "PDF Export Failed",
        "Unable to create the attendance PDF. Please try again."
      );
    } finally {
      setExportingPDF(false);
    }
  };

  // LOADING SCREEN
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
        />

        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={colors.primary}
          />

          <Text style={styles.loadingText}>
            Loading attendance reports...
          </Text>
        </View>

        <AppBottomTabs />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>
              Attendance Reports
            </Text>

            <Text style={styles.subtitle}>
              Monitor student attendance performance
            </Text>
          </View>

          <Pressable
            style={styles.historyButton}
            onPress={() => router.push("/attendance-history")}
            accessibilityRole="button"
          >
            <Text style={styles.historyButtonText}>
              History
            </Text>
          </Pressable>
        </View>

        {/* EXPORT BUTTONS */}
        <Pressable
          style={[
            styles.exportButton,
            (exportingCSV || exportingPDF) && styles.disabledButton,
          ]}
          onPress={exportToCSV}
          disabled={exportingCSV || exportingPDF}
          accessibilityRole="button"
        >
          {exportingCSV ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.exportIcon}>📥</Text>
          )}

          <Text style={styles.exportButtonText}>
            {exportingCSV ? "Preparing CSV..." : "Export Filtered Records to CSV"}
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.pdfButton,
            (exportingCSV || exportingPDF) && styles.disabledButton,
          ]}
          onPress={exportToPDF}
          disabled={exportingCSV || exportingPDF}
          accessibilityRole="button"
        >
          {exportingPDF ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.exportIcon}>📄</Text>
          )}

          <Text style={styles.exportButtonText}>
            {exportingPDF ? "Preparing PDF..." : "Export Filtered Records to PDF"}
          </Text>
        </Pressable>

        <Text style={styles.exportHelper}>
          Exports include the records matching your selected filters.
        </Text>

        {/* FILTERS */}
        <View style={styles.filterCard}>
          <View style={styles.filterHeader}>
            <Text style={styles.cardTitle}>Report Filters</Text>

            <Pressable onPress={resetFilters}>
              <Text style={styles.resetText}>Reset All</Text>
            </Pressable>
          </View>

          <Text style={styles.inputLabel}>Search Student</Text>

          <View style={styles.searchContainer}>
            <Text style={styles.searchIcon}>🔍</Text>

            <TextInput
              style={styles.searchInput}
              placeholder="Name, Student ID or department"
              placeholderTextColor={colors.secondaryText}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
            />
          </View>

          <Text style={styles.inputLabel}>Department</Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.departmentList}
          >
            {departments.map((department) => (
              <Pressable
                key={department}
                onPress={() => setSelectedDepartment(department)}
                style={[
                  styles.departmentChip,
                  selectedDepartment === department &&
                    styles.activeDepartmentChip,
                ]}
              >
                <Text
                  style={[
                    styles.departmentChipText,
                    selectedDepartment === department &&
                      styles.activeDepartmentChipText,
                  ]}
                >
                  {department}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.inputLabel}>Attendance Status</Text>

          <View style={styles.filterRow}>
            {(["All", "Present", "Absent"] as const).map(
              (filter) => (
                <Pressable
                  key={filter}
                  onPress={() => setSelectedFilter(filter)}
                  style={[
                    styles.filterButton,
                    selectedFilter === filter && styles.activeFilter,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      selectedFilter === filter &&
                        styles.activeFilterText,
                    ]}
                  >
                    {filter}
                  </Text>
                </Pressable>
              )
            )}
          </View>

          <View style={styles.dateFilterHeader}>
            <Text style={styles.inputLabel}>Date Range</Text>

            <Pressable
              onPress={() =>
                setDateFilterEnabled(!dateFilterEnabled)
              }
              style={[
                styles.toggleButton,
                dateFilterEnabled && styles.toggleButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.toggleText,
                  dateFilterEnabled && styles.toggleTextActive,
                ]}
              >
                {dateFilterEnabled ? "Enabled" : "Disabled"}
              </Text>
            </Pressable>
          </View>

          {dateFilterEnabled && (
            <>
              <TextInput
                style={styles.dateInput}
                placeholder="Start date: YYYY-MM-DD"
                placeholderTextColor={colors.secondaryText}
                value={startDate}
                onChangeText={setStartDate}
                autoCapitalize="none"
              />

              <TextInput
                style={styles.dateInput}
                placeholder="End date: YYYY-MM-DD"
                placeholderTextColor={colors.secondaryText}
                value={endDate}
                onChangeText={setEndDate}
                autoCapitalize="none"
              />

              <Text style={styles.dateHint}>
                Example: 2026-12-01
              </Text>

              {startDate &&
                !isValidDate(startDate) && (
                  <Text style={styles.validationText}>
                    Enter a valid start date.
                  </Text>
                )}

              {endDate &&
                !isValidDate(endDate) && (
                  <Text style={styles.validationText}>
                    Enter a valid end date.
                  </Text>
                )}

              {startDate &&
                endDate &&
                isValidDate(startDate) &&
                isValidDate(endDate) &&
                startDate > endDate && (
                  <Text style={styles.validationText}>
                    Start date cannot be after end date.
                  </Text>
                )}
            </>
          )}

          <Text style={styles.resultCount}>
            Showing {filteredRecords.length} of {records.length} records
          </Text>
        </View>

        {/* OVERALL STATISTICS */}
        <Text style={styles.sectionTitle}>
          Overall Statistics
        </Text>

        <View style={styles.statsGrid}>
          <StatCard
            title="Total Records"
            value={statistics.total}
            color={colors.primary}
            styles={styles}
          />

          <StatCard
            title="Present"
            value={statistics.present}
            color="#16A34A"
            styles={styles}
          />

          <StatCard
            title="Absent"
            value={statistics.absent}
            color="#DC2626"
            styles={styles}
          />

          <StatCard
            title="Attendance Rate"
            value={`${statistics.percentage}%`}
            color="#D97706"
            styles={styles}
          />
        </View>

        {/* OVERALL RATE */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Overall Attendance Rate
          </Text>

          <Text style={styles.percentageText}>
            {statistics.percentage}%
          </Text>

          <View style={styles.progressBackground}>
            <View
              style={[
                styles.progressFill,
                { width: `${statistics.percentage}%` },
              ]}
            />
          </View>

          <Text style={styles.helperText}>
            {statistics.present} present out of {statistics.total} attendance records
          </Text>
        </View>

        {/* TOP PERFORMERS */}
        <Text style={styles.sectionTitle}>
          Top Performing Students
        </Text>

        {topStudents.length === 0 ? (
          <EmptyState styles={styles} />
        ) : (
          topStudents.map((student, index) => (
            <StudentPerformanceCard
              key={student.studentId}
              student={student}
              rank={index + 1}
              styles={styles}
            />
          ))
        )}

        {/* LOWEST PERFORMERS */}
        <Text style={styles.sectionTitle}>
          Lowest Attendance Students
        </Text>

        {lowestStudents.length === 0 ? (
          <EmptyState styles={styles} />
        ) : (
          lowestStudents.map((student, index) => (
            <StudentPerformanceCard
              key={student.studentId}
              student={student}
              rank={index + 1}
              styles={styles}
              low
            />
          ))
        )}

        {/* ALL STUDENT PERFORMANCE */}
        <Text style={styles.sectionTitle}>
          Student Performance
        </Text>

        {studentReports.length === 0 ? (
          <EmptyState styles={styles} />
        ) : (
          studentReports.map((student) => (
            <StudentPerformanceCard
              key={student.studentId}
              student={student}
              styles={styles}
            />
          ))
        )}

        {/* DAILY REPORTS */}
        <Text style={styles.sectionTitle}>
          Daily Reports
        </Text>

        {dailyReports.length === 0 ? (
          <EmptyState styles={styles} />
        ) : (
          dailyReports.map((day) => {
            const rate =
              day.total > 0
                ? Math.round((day.present / day.total) * 100)
                : 0;

            return (
              <View key={day.date} style={styles.dailyCard}>
                <View style={styles.dailyHeader}>
                  <Text style={styles.dailyDate}>
                    {formatDate(day.date)}
                  </Text>

                  <Text style={styles.dailyPercentage}>
                    {rate}%
                  </Text>
                </View>

                <View style={styles.progressBackground}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${rate}%` },
                    ]}
                  />
                </View>

                <View style={styles.dailyStats}>
                  <Text style={styles.presentText}>
                    Present: {day.present}
                  </Text>

                  <Text style={styles.absentText}>
                    Absent: {day.absent}
                  </Text>

                  <Text style={styles.helperText}>
                    Total: {day.total}
                  </Text>
                </View>
              </View>
            );
          })
        )}

        {/* RECORDS */}
        <Text style={styles.sectionTitle}>
          Attendance Records
        </Text>

        {filteredRecords.length === 0 ? (
          <EmptyState styles={styles} />
        ) : (
          filteredRecords.map((record, index) => (
            <View
              key={`${record.studentId}-${record.date}-${index}`}
              style={styles.recordCard}
            >
              <View style={styles.recordInfo}>
                <Text style={styles.studentName}>
                  {record.studentName}
                </Text>

                <Text style={styles.helperText}>
                  ID: {record.studentId}
                </Text>

                <Text style={styles.helperText}>
                  {record.department} • {formatDate(record.date)}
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
                      ? styles.presentBadgeText
                      : styles.absentBadgeText,
                  ]}
                >
                  {record.status}
                </Text>
              </View>
            </View>
          ))
        )}

        {/* NAVIGATION */}
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/attendance")}
        >
          <Text style={styles.primaryButtonText}>
            Go to Attendance Management
          </Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push("/attendance-history")}
        >
          <Text style={styles.secondaryButtonText}>
            View Attendance History
          </Text>
        </Pressable>

        {/* FOOTER */}
        <View style={styles.footer}>
          <Text style={styles.footerTitle}>
            Attendance Management System
          </Text>

          <Text style={styles.footerSubtitle}>
            Student Attendance Analytics & Reports
          </Text>
        </View>
      </ScrollView>

      <AppBottomTabs />
    </SafeAreaView>
  );
}

// STAT CARD
function StatCard({
  title,
  value,
  color,
  styles,
}: {
  title: string;
  value: number | string;
  color: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, { color }]}>
        {value}
      </Text>

      <Text style={styles.statTitle}>
        {title}
      </Text>
    </View>
  );
}

// STUDENT PERFORMANCE CARD
function StudentPerformanceCard({
  student,
  rank,
  styles,
  low = false,
}: {
  student: StudentReport;
  rank?: number;
  styles: ReturnType<typeof createStyles>;
  low?: boolean;
}) {
  return (
    <View style={styles.studentCard}>
      <View style={styles.studentHeader}>
        <View style={styles.studentInfo}>
          <Text style={styles.studentName}>
            {rank ? `#${rank}  ` : ""}
            {student.studentName}
          </Text>

          <Text style={styles.department}>
            ID: {student.studentId} • {student.department}
          </Text>
        </View>

        <Text
          style={[
            styles.studentPercentage,
            low && styles.lowPercentage,
          ]}
        >
          {student.percentage}%
        </Text>
      </View>

      <View style={styles.progressBackground}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${student.percentage}%`,
              backgroundColor: low ? "#DC2626" : "#16A34A",
            },
          ]}
        />
      </View>

      <View style={styles.studentStats}>
        <Text style={styles.presentText}>
          Present: {student.present}
        </Text>

        <Text style={styles.absentText}>
          Absent: {student.absent}
        </Text>

        <Text style={styles.helperText}>
          Total: {student.total}
        </Text>
      </View>
    </View>
  );
}

// EMPTY STATE
function EmptyState({
  styles,
}: {
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>📊</Text>

      <Text style={styles.emptyTitle}>
        No Attendance Data
      </Text>

      <Text style={styles.helperText}>
        Attendance records will appear here after you save attendance or change your filters.
      </Text>
    </View>
  );
}

// STYLES
function createStyles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      padding: 18,
      paddingBottom: 35,
    },

    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 20,
    },

    headerText: {
      flex: 1,
      marginRight: 10,
    },

    title: {
      fontSize: 25,
      fontWeight: "800",
      color: colors.heading,
    },

    subtitle: {
      fontSize: 13,
      color: colors.secondaryText,
      marginTop: 5,
    },

    historyButton: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 10,
    },

    historyButtonText: {
      color: colors.primary,
      fontWeight: "700",
    },

    exportButton: {
      backgroundColor: "#15803D",
      padding: 16,
      borderRadius: 13,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginTop: 5,
    },

    pdfButton: {
      backgroundColor: "#1D4ED8",
      padding: 16,
      borderRadius: 13,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginTop: 12,
    },

    disabledButton: {
      opacity: 0.6,
    },

    exportIcon: {
      fontSize: 19,
      marginRight: 8,
    },

    exportButtonText: {
      color: "#FFFFFF",
      fontSize: 13,
      fontWeight: "800",
    },

    exportHelper: {
      color: colors.secondaryText,
      fontSize: 11,
      textAlign: "center",
      marginTop: 8,
    },

    filterCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 15,
      marginTop: 22,
    },

    filterHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 15,
    },

    cardTitle: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.heading,
    },

    resetText: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 12,
    },

    inputLabel: {
      color: colors.heading,
      fontWeight: "700",
      fontSize: 12,
      marginBottom: 8,
      marginTop: 12,
    },

    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
    },

    searchIcon: {
      fontSize: 15,
      marginRight: 8,
    },

    searchInput: {
      flex: 1,
      color: colors.text,
      paddingVertical: 12,
      fontSize: 13,
    },

    departmentList: {
      gap: 8,
      paddingVertical: 3,
    },

    departmentChip: {
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      paddingHorizontal: 13,
      paddingVertical: 8,
    },

    activeDepartmentChip: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },

    departmentChipText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "600",
    },

    activeDepartmentChipText: {
      color: "#FFFFFF",
    },

    filterRow: {
      flexDirection: "row",
      gap: 8,
    },

    filterButton: {
      flex: 1,
      paddingVertical: 10,
      alignItems: "center",
      borderRadius: 10,
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
    },

    activeFilter: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },

    filterText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "600",
    },

    activeFilterText: {
      color: "#FFFFFF",
    },

    dateFilterHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },

    toggleButton: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
    },

    toggleButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },

    toggleText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "700",
    },

    toggleTextActive: {
      color: "#FFFFFF",
    },

    dateInput: {
      backgroundColor: colors.input,
      color: colors.text,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 12,
      fontSize: 13,
      marginTop: 9,
    },

    dateHint: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 7,
    },

    validationText: {
      color: "#DC2626",
      fontSize: 11,
      marginTop: 6,
    },

    resultCount: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 12,
      marginTop: 16,
    },

    sectionTitle: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.heading,
      marginTop: 24,
      marginBottom: 12,
    },

    statsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: 10,
    },

    statCard: {
      width: "48%",
      minHeight: 105,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 15,
      justifyContent: "center",
    },

    statValue: {
      fontSize: 27,
      fontWeight: "800",
    },

    statTitle: {
      color: colors.secondaryText,
      fontSize: 12,
      fontWeight: "600",
      marginTop: 7,
    },

    card: {
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 18,
      marginTop: 18,
      borderWidth: 1,
      borderColor: colors.border,
    },

    percentageText: {
      fontSize: 34,
      fontWeight: "800",
      color: colors.primary,
      marginVertical: 12,
    },

    progressBackground: {
      height: 9,
      backgroundColor: isDark ? "#374151" : "#E5E7EB",
      borderRadius: 20,
      overflow: "hidden",
    },

    progressFill: {
      height: "100%",
      backgroundColor: "#16A34A",
      borderRadius: 20,
    },

    helperText: {
      color: colors.secondaryText,
      fontSize: 12,
      marginTop: 7,
    },

    studentCard: {
      backgroundColor: colors.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      marginBottom: 10,
    },

    studentHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },

    studentInfo: {
      flex: 1,
      marginRight: 10,
    },

    studentName: {
      color: colors.heading,
      fontSize: 14,
      fontWeight: "700",
    },

    department: {
      color: colors.secondaryText,
      fontSize: 11,
      marginTop: 4,
    },

    studentPercentage: {
      color: "#16A34A",
      fontSize: 20,
      fontWeight: "800",
    },

    lowPercentage: {
      color: "#DC2626",
    },

    studentStats: {
      flexDirection: "row",
      justifyContent: "space-between",
      flexWrap: "wrap",
      marginTop: 9,
    },

    presentText: {
      color: "#16A34A",
      fontSize: 12,
      fontWeight: "700",
    },

    absentText: {
      color: "#DC2626",
      fontSize: 12,
      fontWeight: "700",
    },

    dailyCard: {
      backgroundColor: colors.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      marginBottom: 10,
    },

    dailyHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12,
    },

    dailyDate: {
      color: colors.heading,
      fontWeight: "700",
      fontSize: 14,
    },

    dailyPercentage: {
      color: colors.primary,
      fontWeight: "800",
      fontSize: 17,
    },

    dailyStats: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 12,
      flexWrap: "wrap",
    },

    recordCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
      borderRadius: 12,
      marginBottom: 9,
    },

    recordInfo: {
      flex: 1,
      marginRight: 10,
    },

    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
    },

    presentBadge: {
      backgroundColor: isDark ? "#14532D" : "#DCFCE7",
    },

    absentBadge: {
      backgroundColor: isDark ? "#7F1D1D" : "#FEE2E2",
    },

    statusText: {
      fontSize: 11,
      fontWeight: "800",
    },

    presentBadgeText: {
      color: isDark ? "#86EFAC" : "#166534",
    },

    absentBadgeText: {
      color: isDark ? "#FCA5A5" : "#991B1B",
    },

    emptyContainer: {
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 25,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },

    emptyIcon: {
      fontSize: 35,
      marginBottom: 10,
    },

    emptyTitle: {
      color: colors.heading,
      fontSize: 16,
      fontWeight: "800",
      marginBottom: 5,
    },

    primaryButton: {
      backgroundColor: colors.primary,
      padding: 16,
      borderRadius: 12,
      alignItems: "center",
      marginTop: 25,
    },

    primaryButtonText: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "800",
    },

    secondaryButton: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      borderRadius: 12,
      alignItems: "center",
      marginTop: 10,
    },

    secondaryButtonText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: "800",
    },

    footer: {
      alignItems: "center",
      marginTop: 25,
      marginBottom: 10,
    },

    footerTitle: {
      color: colors.heading,
      fontSize: 12,
      fontWeight: "800",
    },

    footerSubtitle: {
      color: colors.secondaryText,
      fontSize: 10,
      marginTop: 5,
    },

    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },

    loadingText: {
      color: colors.secondaryText,
      marginTop: 12,
    },
  });
}
