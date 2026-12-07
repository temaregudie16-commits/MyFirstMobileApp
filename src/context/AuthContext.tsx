
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";

type User = {
  email: string;
  name: string;
};

type AuthContextType = {
  user: User | null;
  userEmail: string | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_KEY = "@my_first_mobile_app_auth";
const USERS_KEY = "@my_first_mobile_app_registered_users";

type StoredUser = User & {
  password: string;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadSession = async () => {
      try {
        const savedUser = await AsyncStorage.getItem(AUTH_KEY);

        if (savedUser) {
          const parsedUser: User = JSON.parse(savedUser);

          if (parsedUser.email) {
            setUser(parsedUser);
          }
        }
      } catch (error) {
        console.error("Session loading failed:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadSession();
  }, []);

  const register = async (
    name: string,
    email: string,
    password: string
  ) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      throw new Error("All fields are required.");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("Please enter a valid email.");
    }

    if (password.length < 6) {
      throw new Error("Password must contain at least 6 characters.");
    }

    const savedUsers = await AsyncStorage.getItem(USERS_KEY);
    const users: StoredUser[] = savedUsers ? JSON.parse(savedUsers) : [];

    const exists = users.some(
      (item) => item.email.toLowerCase() === cleanEmail
    );

    if (exists) {
      throw new Error("An account with this email already exists.");
    }

    const newUser: StoredUser = {
      name: cleanName,
      email: cleanEmail,
      password,
    };

    await AsyncStorage.setItem(
      USERS_KEY,
      JSON.stringify([...users, newUser])
    );

    const sessionUser: User = {
      name: cleanName,
      email: cleanEmail,
    };

    await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(sessionUser));
    setUser(sessionUser);
  };

  const login = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      throw new Error("Email and password are required.");
    }

    const savedUsers = await AsyncStorage.getItem(USERS_KEY);
    const users: StoredUser[] = savedUsers ? JSON.parse(savedUsers) : [];

    const matchedUser = users.find(
      (item) =>
        item.email.toLowerCase() === cleanEmail &&
        item.password === password
    );

    if (!matchedUser) {
      throw new Error("Incorrect email or password.");
    }

    const sessionUser: User = {
      name: matchedUser.name,
      email: matchedUser.email,
    };

    await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(sessionUser));
    setUser(sessionUser);
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ) => {
    if (!user) {
      throw new Error("You must be logged in to change your password.");
    }

    if (!currentPassword || !newPassword) {
      throw new Error("All password fields are required.");
    }

    if (newPassword.length < 6) {
      throw new Error("New password must contain at least 6 characters.");
    }

    if (currentPassword === newPassword) {
      throw new Error("New password must be different from current password.");
    }

    const savedUsers = await AsyncStorage.getItem(USERS_KEY);
    const users: StoredUser[] = savedUsers ? JSON.parse(savedUsers) : [];

    const userIndex = users.findIndex(
      (item) => item.email.toLowerCase() === user.email.toLowerCase()
    );

    if (userIndex === -1) {
      throw new Error("Account not found.");
    }

    if (users[userIndex].password !== currentPassword) {
      throw new Error("Current password is incorrect.");
    }

    const updatedUsers = [...users];

    updatedUsers[userIndex] = {
      ...updatedUsers[userIndex],
      password: newPassword,
    };

    await AsyncStorage.setItem(
      USERS_KEY,
      JSON.stringify(updatedUsers)
    );
  };

  const logout = async () => {
    await AsyncStorage.removeItem(AUTH_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userEmail: user?.email ?? null,
        isLoggedIn: user !== null,
        isLoading,
        login,
        register,
        changePassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
