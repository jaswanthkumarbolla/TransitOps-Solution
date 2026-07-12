import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { UserRole } from "../types";

export interface CustomUser {
  id: string;
  email: string;
  role: UserRole;
  name?: string;
}

interface AuthContextType {
  user: CustomUser | null;
  role: UserRole | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  getFreshToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CustomUser | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Validate existing token with the server
  const validateSession = async (savedToken: string) => {
    try {
      const response = await fetch("/api/me", {
        headers: {
          Authorization: `Bearer ${savedToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        // The server returns req.user which has { id, email, role }
        const verifiedUser: CustomUser = {
          id: data.user.id,
          email: data.user.email,
          role: data.user.role as UserRole,
          name: data.user.name || data.user.role,
        };

        setUser(verifiedUser);
        setRole(verifiedUser.role);
        setToken(savedToken);
        
        // Persist in localStorage
        localStorage.setItem("transitops_token", savedToken);
        localStorage.setItem("transitops_user", JSON.stringify(verifiedUser));
      } else {
        // Token is invalid/expired
        clearSession();
      }
    } catch (err) {
      console.error("Session validation failed:", err);
      // Fallback: trust local storage if offline, or clear if security critical. 
      // For a reliable local sandbox, let's clear to avoid stale state.
      clearSession();
    } finally {
      setLoading(false);
    }
  };

  const clearSession = () => {
    setUser(null);
    setRole(null);
    setToken(null);
    localStorage.removeItem("transitops_token");
    localStorage.removeItem("transitops_user");
  };

  useEffect(() => {
    const savedToken = localStorage.getItem("transitops_token");
    const savedUserStr = localStorage.getItem("transitops_user");

    if (savedToken && savedUserStr) {
      validateSession(savedToken);
    } else {
      clearSession();
      setLoading(false);
    }
  }, []);

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Authentication failed");
      }

      const data = await response.json();
      const authenticatedUser: CustomUser = {
        id: data.user.id,
        email: data.user.email,
        role: data.user.role as UserRole,
        name: data.user.name,
      };

      setUser(authenticatedUser);
      setRole(authenticatedUser.role);
      setToken(data.token);

      localStorage.setItem("transitops_token", data.token);
      localStorage.setItem("transitops_user", JSON.stringify(authenticatedUser));
    } catch (err) {
      clearSession();
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      clearSession();
    } finally {
      setLoading(false);
    }
  };

  const getFreshToken = async (): Promise<string | null> => {
    const savedToken = localStorage.getItem("transitops_token");
    return savedToken || token;
  };

  const value = {
    user,
    role,
    token,
    loading,
    login,
    logout,
    getFreshToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
