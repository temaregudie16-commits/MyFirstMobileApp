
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
  StyleSheet,
  FlatList,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
  StatusBar,
  Keyboard,
} from "react-native";

import { router } from "expo-router";
import NetInfo from "@react-native-community/netinfo";

import AppBottomTabs from "../components/app-bottom-tabs";
import { useTheme } from "../context/ThemeContext";

type ApiUser = {
  id: number;
  name: string;
  username: string;
  email: string;
  phone: string;
  website: string;
  company: {
    name: string;
    catchPhrase?: string;
    bs?: string;
  };
};

type UserFormData = {
  name: string;
  username: string;
  email: string;
  phone: string;
  website: string;
  company: {
    name: string;
  };
};

const API_URL = "https://jsonplaceholder.typicode.com/users";
const PAGE_SIZE = 5;
const REQUEST_TIMEOUT = 15000;

async function apiRequest(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT
  );

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "AbortError"
    ) {
      throw new Error("Request timed out. Please try again.");
    }

    throw new Error(
      "Network error. Check your internet connection."
    );
  } finally {
    clearTimeout(timeout);
  }
}

export default function ApiUsersScreen() {
  const { isDark, colors, isThemeLoading } = useTheme();

  const [users, setUsers] = useState<ApiUser[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [isConnected, setIsConnected] = useState<boolean | null>(null);

  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<ApiUser | null>(null);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [company, setCompany] = useState("");

  const styles = createStyles(colors, isDark);

  // Monitor internet connection.
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(
        state.isConnected === true &&
          state.isInternetReachable !== false
      );
    });

    return unsubscribe;
  }, []);

  // Fetch users.
  const fetchUsers = useCallback(async (showLoader = true) => {
    try {
      setError("");

      if (showLoader) {
        setLoading(true);
      }

      const network = await NetInfo.fetch();

      if (network.isConnected === false) {
        throw new Error(
          "No internet connection. Please connect and retry."
        );
      }

      const response = await apiRequest(API_URL);

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const data: unknown = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Invalid data received from server.");
      }

      setUsers(data as ApiUser[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load users."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchUsers(false);
  }, [fetchUsers]);

  // Form helpers.
  const clearForm = () => {
    setName("");
    setUsername("");
    setEmail("");
    setPhone("");
    setWebsite("");
    setCompany("");
    setEditingUser(null);
    setShowForm(false);
    Keyboard.dismiss();
  };

  const openAddForm = () => {
    clearForm();
    setShowForm(true);
  };

  const openEditForm = (user: ApiUser) => {
    setEditingUser(user);
    setName(user.name);
    setUsername(user.username);
    setEmail(user.email);
    setPhone(user.phone);
    setWebsite(user.website);
    setCompany(user.company?.name || "");
    setShowForm(true);
  };

  const validateForm = (): boolean => {
    if (
      !name.trim() ||
      !username.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !company.trim()
    ) {
      Alert.alert(
        "Validation Error",
        "Please fill in all required fields."
      );
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert(
        "Invalid Email",
        "Please enter a valid email address."
      );
      return false;
    }

    if (name.trim().length < 3) {
      Alert.alert(
        "Invalid Name",
        "Name must contain at least 3 characters."
      );
      return false;
    }

    if (username.trim().length < 3) {
      Alert.alert(
        "Invalid Username",
        "Username must contain at least 3 characters."
      );
      return false;
    }

    return true;
  };

  // Add or update user.
  const saveUser = async () => {
    if (saving || !validateForm()) {
      return;
    }

    Keyboard.dismiss();

    try {
      setSaving(true);

      const network = await NetInfo.fetch();

      if (network.isConnected === false) {
        throw new Error("No internet connection.");
      }

      const userData: UserFormData = {
        name: name.trim(),
        username: username.trim(),
        email: email.trim(),
        phone: phone.trim(),
        website: website.trim(),
        company: {
          name: company.trim(),
        },
      };

      const isEditing = editingUser !== null;

      const response = await apiRequest(
        isEditing
          ? `${API_URL}/${editingUser.id}`
          : API_URL,
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(userData),
        }
      );

      if (!response.ok) {
        throw new Error(`Unable to save user: ${response.status}`);
      }

      const savedUser: ApiUser = await response.json();

      if (isEditing && editingUser) {
        setUsers((previous) =>
          previous.map((user) =>
            user.id === editingUser.id
              ? {
                  ...user,
                  ...savedUser,
                  ...userData,
                  company: userData.company,
                }
              : user
          )
        );

        Alert.alert("Success", "User updated successfully.");
      } else {
        setUsers((previous) => [
          {
            ...savedUser,
            ...userData,
            company: userData.company,
          },
          ...previous,
        ]);

        setPage(1);
        Alert.alert("Success", "User added successfully.");
      }

      clearForm();
    } catch (err) {
      Alert.alert(
        "Error",
        err instanceof Error ? err.message : "Unable to save user."
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete user.
  const deleteUser = (user: ApiUser) => {
    if (deletingId !== null) {
      return;
    }

    Alert.alert(
      "Delete User",
      `Are you sure you want to delete ${user.name}?`,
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
              setDeletingId(user.id);

              const network = await NetInfo.fetch();

              if (network.isConnected === false) {
                throw new Error("No internet connection.");
              }

              const response = await apiRequest(
                `${API_URL}/${user.id}`,
                { method: "DELETE" }
              );

              if (!response.ok) {
                throw new Error(`Delete failed: ${response.status}`);
              }

              setUsers((previous) =>
                previous.filter((item) => item.id !== user.id)
              );

              Alert.alert("Success", "User deleted successfully.");
            } catch (err) {
              Alert.alert(
                "Error",
                err instanceof Error ? err.message : "Delete failed."
              );
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  // Search, filter and sort.
  const filteredUsers = useMemo(() => {
    let result = [...users];

    const searchText = search.trim().toLowerCase();
    const companyText = companyFilter.trim().toLowerCase();

    if (searchText) {
      result = result.filter(
        (user) =>
          user.name.toLowerCase().includes(searchText) ||
          user.username.toLowerCase().includes(searchText) ||
          user.email.toLowerCase().includes(searchText)
      );
    }

    if (companyText) {
      result = result.filter((user) =>
        user.company?.name?.toLowerCase().includes(companyText)
      );
    }

    result.sort((a, b) => {
      const comparison = a.name.localeCompare(b.name);
      return sortOrder === "asc" ? comparison : -comparison;
    });

    return result;
  }, [users, search, companyFilter, sortOrder]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredUsers.length / PAGE_SIZE)
  );

  const displayedUsers = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredUsers.slice(start, start + PAGE_SIZE);
  }, [filteredUsers, page]);

  useEffect(() => {
    setPage(1);
  }, [search, companyFilter, sortOrder]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const openUserDetails = (user: ApiUser) => {
    router.push({
      pathname: "/api-user-details",
      params: { id: user.id.toString() },
    });
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: colors.input,
      borderColor: colors.border,
      color: colors.heading,
    },
  ];

  const renderUser = ({ item }: { item: ApiUser }) => (
    <View style={styles.userCard}>
      <Pressable
        style={styles.userRow}
        onPress={() => openUserDetails(item)}
        accessibilityRole="button"
        accessibilityLabel={`View details for ${item.name}`}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {item.name.charAt(0).toUpperCase()}
          </Text>
        </View>

        <View style={styles.userInfo}>
          <Text style={styles.userName}>{item.name}</Text>
          <Text style={styles.username}>@{item.username}</Text>
          <Text style={styles.email}>{item.email}</Text>
          <Text style={styles.companyName}>
            {item.company?.name || "No company"}
          </Text>
          <Text style={styles.hint}>Tap to view details →</Text>
        </View>

        <Text style={styles.detailsArrow}>›</Text>
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          style={styles.editButton}
          onPress={() => openEditForm(item)}
        >
          <Text style={styles.actionText}>Edit</Text>
        </Pressable>

        <Pressable
          style={[
            styles.deleteButton,
            deletingId === item.id && styles.disabled,
          ]}
          onPress={() => deleteUser(item)}
          disabled={deletingId !== null}
        >
          {deletingId === item.id ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.actionText}>Delete</Text>
          )}
        </Pressable>
      </View>
    </View>
  );

  if (isThemeLoading) {
    return (
      <View style={styles.loadingScreen}>
        <StatusBar
          barStyle={isDark ? "light-content" : "dark-content"}
        />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading theme...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
      />

      {isConnected === false && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            No internet connection
          </Text>
        </View>
      )}

      <FlatList
        data={displayedUsers}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderUser}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>API Users</Text>
            <Text style={styles.subtitle}>
              Network-aware user management
            </Text>

            <View style={styles.connectionCard}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      isConnected === null
                        ? "#F59E0B"
                        : isConnected
                          ? "#16A34A"
                          : "#DC2626",
                  },
                ]}
              />

              <Text style={styles.connectionText}>
                {isConnected === null
                  ? "Checking connection..."
                  : isConnected
                    ? "Internet Connected"
                    : "You are Offline"}
              </Text>
            </View>

            {!!error && users.length > 0 && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{error}</Text>
                <Pressable onPress={() => fetchUsers()}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            )}

            <View style={styles.statsCard}>
              <Text style={styles.statsNumber}>{users.length}</Text>
              <Text style={styles.statsLabel}>Total Users</Text>
            </View>

            <Pressable
              style={styles.addButton}
              onPress={openAddForm}
            >
              <Text style={styles.addButtonText}>
                + Add New User
              </Text>
            </Pressable>

            {showForm && (
              <View style={styles.formCard}>
                <Text style={styles.formTitle}>
                  {editingUser ? "Edit User" : "Add New User"}
                </Text>

                <Text style={styles.requiredNote}>
                  Fields marked with * are required.
                </Text>

                <TextInput
                  style={inputStyle}
                  placeholder="Full Name *"
                  placeholderTextColor={colors.secondaryText}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  maxLength={80}
                />

                <TextInput
                  style={inputStyle}
                  placeholder="Username *"
                  placeholderTextColor={colors.secondaryText}
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  maxLength={40}
                />

                <TextInput
                  style={inputStyle}
                  placeholder="Email *"
                  placeholderTextColor={colors.secondaryText}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={120}
                />

                <TextInput
                  style={inputStyle}
                  placeholder="Phone *"
                  placeholderTextColor={colors.secondaryText}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  maxLength={30}
                />

                <TextInput
                  style={inputStyle}
                  placeholder="Website (optional)"
                  placeholderTextColor={colors.secondaryText}
                  value={website}
                  onChangeText={setWebsite}
                  autoCapitalize="none"
                  maxLength={120}
                />

                <TextInput
                  style={inputStyle}
                  placeholder="Company *"
                  placeholderTextColor={colors.secondaryText}
                  value={company}
                  onChangeText={setCompany}
                  maxLength={100}
                />

                <Pressable
                  style={[
                    styles.saveButton,
                    saving && styles.disabled,
                  ]}
                  onPress={saveUser}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.actionText}>
                      {editingUser ? "Update User" : "Save User"}
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  style={styles.cancelButton}
                  onPress={clearForm}
                  disabled={saving}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
              </View>
            )}

            <Text style={styles.sectionTitle}>
              Search and Filter
            </Text>

            <TextInput
              style={inputStyle}
              placeholder="Search name, username or email..."
              placeholderTextColor={colors.secondaryText}
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <TextInput
              style={inputStyle}
              placeholder="Filter by company..."
              placeholderTextColor={colors.secondaryText}
              value={companyFilter}
              onChangeText={setCompanyFilter}
              autoCapitalize="none"
            />

            <View style={styles.filterRow}>
              <Pressable
                style={styles.filterButton}
                onPress={() =>
                  setSortOrder((current) =>
                    current === "asc" ? "desc" : "asc"
                  )
                }
              >
                <Text style={styles.filterText}>
                  Sort: {sortOrder === "asc" ? "A-Z ↑" : "Z-A ↓"}
                </Text>
              </Pressable>

              <Pressable
                style={styles.clearButton}
                onPress={() => {
                  setSearch("");
                  setCompanyFilter("");
                  setSortOrder("asc");
                }}
              >
                <Text style={styles.clearText}>Clear Filters</Text>
              </Pressable>
            </View>

            <Text style={styles.resultText}>
              Showing {displayedUsers.length} of{" "}
              {filteredUsers.length} users
            </Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}>
              <ActivityIndicator
                size="large"
                color={colors.primary}
              />
              <Text style={styles.emptyText}>Loading users...</Text>
            </View>
          ) : (
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>👥</Text>
              <Text style={styles.emptyTitle}>
                {error ? "Unable to Load Users" : "No Users Found"}
              </Text>
              <Text style={styles.emptyText}>
                {error || "Try changing your search or filter."}
              </Text>

              <Pressable
                style={styles.retryButton}
                onPress={() =>
                  error
                    ? fetchUsers()
                    : (setSearch(""), setCompanyFilter(""))
                }
              >
                <Text style={styles.actionText}>
                  {error ? "Retry" : "Clear Filters"}
                </Text>
              </Pressable>
            </View>
          )
        }
        ListFooterComponent={
          <View>
            {filteredUsers.length > 0 && (
              <View style={styles.pagination}>
                <Pressable
                  style={[
                    styles.pageButton,
                    page === 1 && styles.disabled,
                  ]}
                  disabled={page === 1}
                  onPress={() => setPage((current) => current - 1)}
                >
                  <Text style={styles.actionText}>Previous</Text>
                </Pressable>

                <Text style={styles.pageInfo}>
                  Page {page} of {totalPages}
                </Text>

                <Pressable
                  style={[
                    styles.pageButton,
                    page === totalPages && styles.disabled,
                  ]}
                  disabled={page === totalPages}
                  onPress={() => setPage((current) => current + 1)}
                >
                  <Text style={styles.actionText}>Next</Text>
                </Pressable>
              </View>
            )}
            <View style={{ height: 20 }} />
          </View>
        }
      />

      <AppBottomTabs />
    </View>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"],
  isDark: boolean
) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingScreen: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
    },
    loadingText: {
      color: colors.text,
      marginTop: 10,
      fontSize: 13,
      fontWeight: "600",
    },
    listContent: {
      padding: 18,
      paddingBottom: 10,
    },
    title: {
      fontSize: 28,
      fontWeight: "900",
      marginTop: 15,
      color: colors.heading,
    },
    subtitle: {
      marginTop: 5,
      marginBottom: 18,
      fontSize: 12,
      color: colors.secondaryText,
    },
    offlineBanner: {
      backgroundColor: "#DC2626",
      padding: 9,
      alignItems: "center",
    },
    offlineText: {
      color: "#FFFFFF",
      fontWeight: "bold",
    },
    connectionCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 13,
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 15,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginRight: 9,
    },
    connectionText: {
      color: colors.text,
      fontWeight: "600",
      fontSize: 12,
    },
    errorBanner: {
      backgroundColor: isDark ? "#451A1A" : "#FEF2F2",
      borderColor: isDark ? "#7F1D1D" : "#FECACA",
      borderWidth: 1,
      borderRadius: 10,
      padding: 12,
      marginBottom: 15,
    },
    errorBannerText: {
      color: colors.danger,
      fontSize: 12,
      marginBottom: 8,
    },
    retryText: {
      color: colors.primary,
      fontWeight: "900",
      fontSize: 12,
    },
    statsCard: {
      backgroundColor: "#2563EB",
      borderRadius: 15,
      padding: 20,
      alignItems: "center",
      marginBottom: 15,
    },
    statsNumber: {
      color: "#FFFFFF",
      fontSize: 32,
      fontWeight: "900",
    },
    statsLabel: {
      color: "#DBEAFE",
      marginTop: 4,
      fontSize: 12,
    },
    addButton: {
      backgroundColor: "#2563EB",
      padding: 15,
      borderRadius: 10,
      alignItems: "center",
      marginBottom: 20,
    },
    addButtonText: {
      color: "#FFFFFF",
      fontWeight: "900",
      fontSize: 13,
    },
    formCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      borderRadius: 14,
      marginBottom: 20,
    },
    formTitle: {
      fontSize: 20,
      fontWeight: "900",
      marginBottom: 5,
      color: colors.heading,
    },
    requiredNote: {
      fontSize: 11,
      color: colors.secondaryText,
      marginBottom: 14,
    },
    input: {
      borderWidth: 1,
      borderRadius: 10,
      padding: 13,
      marginBottom: 10,
      fontSize: 13,
    },
    saveButton: {
      backgroundColor: "#16A34A",
      padding: 14,
      borderRadius: 10,
      alignItems: "center",
      marginTop: 3,
    },
    cancelButton: {
      backgroundColor: colors.border,
      padding: 13,
      borderRadius: 10,
      alignItems: "center",
      marginTop: 9,
    },
    cancelText: {
      color: colors.text,
      fontWeight: "bold",
    },
    disabled: {
      opacity: 0.5,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: "900",
      marginBottom: 12,
      color: colors.heading,
    },
    filterRow: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 12,
    },
    filterButton: {
      flex: 1,
      backgroundColor: isDark ? "#1E3A5F" : "#DBEAFE",
      padding: 12,
      borderRadius: 9,
      alignItems: "center",
    },
    filterText: {
      color: colors.primary,
      fontWeight: "900",
      fontSize: 11,
    },
    clearButton: {
      flex: 1,
      backgroundColor: colors.border,
      padding: 12,
      borderRadius: 9,
      alignItems: "center",
    },
    clearText: {
      color: colors.text,
      fontWeight: "900",
      fontSize: 11,
    },
    resultText: {
      marginBottom: 12,
      color: colors.secondaryText,
      fontSize: 11,
    },
    userCard: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 14,
      padding: 15,
      marginBottom: 13,
      elevation: 2,
      shadowColor: "#000000",
      shadowOpacity: 0.04,
      shadowRadius: 7,
      shadowOffset: { width: 0, height: 2 },
    },
    userRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    avatar: {
      width: 52,
      height: 52,
      borderRadius: 28,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 13,
      backgroundColor: isDark ? "#1E3A5F" : "#DBEAFE",
    },
    avatarText: {
      fontSize: 23,
      fontWeight: "900",
      color: colors.primary,
    },
    userInfo: {
      flex: 1,
    },
    userName: {
      fontSize: 16,
      fontWeight: "900",
      color: colors.heading,
    },
    username: {
      fontSize: 12,
      marginTop: 3,
      color: colors.secondaryText,
    },
    email: {
      fontSize: 12,
      marginTop: 4,
      color: colors.text,
    },
    companyName: {
      fontSize: 12,
      marginTop: 4,
      fontWeight: "700",
      color: colors.primary,
    },
    hint: {
      fontSize: 10,
      marginTop: 6,
      color: colors.secondaryText,
    },
    detailsArrow: {
      fontSize: 25,
      color: colors.secondaryText,
      marginLeft: 5,
    },
    actions: {
      flexDirection: "row",
      gap: 10,
      marginTop: 14,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 12,
    },
    editButton: {
      flex: 1,
      backgroundColor: "#2563EB",
      padding: 10,
      borderRadius: 8,
      alignItems: "center",
    },
    deleteButton: {
      flex: 1,
      backgroundColor: "#DC2626",
      padding: 10,
      borderRadius: 8,
      alignItems: "center",
    },
    actionText: {
      color: "#FFFFFF",
      fontWeight: "900",
      fontSize: 12,
    },
    center: {
      padding: 25,
      alignItems: "center",
    },
    emptyIcon: {
      fontSize: 38,
      marginBottom: 10,
    },
    emptyTitle: {
      color: colors.heading,
      fontSize: 16,
      fontWeight: "900",
      marginBottom: 7,
    },
    emptyText: {
      marginTop: 8,
      color: colors.secondaryText,
      textAlign: "center",
      fontSize: 12,
      lineHeight: 19,
    },
    retryButton: {
      backgroundColor: "#2563EB",
      padding: 12,
      borderRadius: 9,
      marginTop: 15,
    },
    pagination: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 12,
      marginBottom: 15,
    },
    pageButton: {
      backgroundColor: "#2563EB",
      paddingVertical: 11,
      paddingHorizontal: 13,
      borderRadius: 9,
    },
    pageInfo: {
      color: colors.heading,
      fontWeight: "900",
      fontSize: 12,
    },
  });
}
