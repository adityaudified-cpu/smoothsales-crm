"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { authApi } from "@/lib/api/auth";
import { setAuthTokens, clearAuthTokens, getAccessToken } from "@/lib/api/client";
import { ROLES, normalizeRole } from "@/lib/auth/permissions";

const AUTH_SESSION_KEY = "smoothsales_auth_user";
const PENDING_OTP_KEY = "smoothsales_pending_otp";

function mapAuthResponse(res) {
  if (!res) return null;
  const fullName = res.fullName || `${res.firstName || ""} ${res.lastName || ""}`.trim();
  const nameParts = fullName.split(" ").filter(Boolean);
  const rawRole =
    res.role ||
    (Array.isArray(res.roles)
      ? res.roles[0]
      : typeof res.roles === "string"
      ? res.roles.split(",")[0]
      : "");
  const role = normalizeRole(rawRole) || ROLES.SALES_USER;
  return {
    id: res.userId,
    email: res.email,
    name: fullName,
    fullName,
    initials: nameParts.map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "U",
    role,
    roles: res.roles || role,
    title: res.designation || role || "Team Member",
    phone: res.phone,
    designation: res.designation,
    avatarUrl: res.avatarUrl,
    tenantId: res.tenantId,
    tenantName: res.tenantName,
    permissions: res.permissions ? Array.from(res.permissions) : [],
    avatarColor: "bg-primary text-primary-foreground",
  };
}

const AuthContext = createContext({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  pendingOtpUser: null,
  login: async () => {},
  register: async () => {},
  verifyOtp: async () => {},
  resendOtp: async () => {},
  acceptInviteSession: () => {},
  refreshSession: async () => {},
  logout: () => {},
  updateUser: () => {},
  switchDemoRole: () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [pendingOtpUser, setPendingOtpUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const persistUser = useCallback((u) => {
    setUser(u);
    try {
      if (u) localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(u));
      else localStorage.removeItem(AUTH_SESSION_KEY);
    } catch {}
  }, []);

  const refreshSession = useCallback(async () => {
    if (!getAccessToken()) return null;
    try {
      const me = await authApi.me();
      const mapped = mapAuthResponse(me);
      if (mapped) persistUser(mapped);
      return mapped;
    } catch {
      return null;
    }
  }, [persistUser]);

  // Hydrate from localStorage on mount and refresh live permissions silently
  useEffect(() => {
    let active = true;
    try {
      const stored = localStorage.getItem(AUTH_SESSION_KEY);
      if (stored) setUser(JSON.parse(stored));
      const pending = localStorage.getItem(PENDING_OTP_KEY);
      if (pending) setPendingOtpUser(JSON.parse(pending));
    } catch {}
    setIsLoading(false);

    if (getAccessToken()) {
      authApi.me()
        .then((me) => {
          if (!active) return;
          const mapped = mapAuthResponse(me);
          if (mapped?.id) persistUser(mapped);
        })
        .catch((err) => {
          if (!active) return;
          // Only a definite auth failure revokes the cached session; network blips keep cached user.
          if (err?.status === 401 || err?.status === 403) {
            clearAuthTokens();
            persistUser(null);
          }
        });
    }
    return () => { active = false; };
  }, [persistUser]);

  const login = async (email, password) => {
    const res = await authApi.login(email, password);

    if (res.requireOtp) {
      const pending = { email, name: res.fullName || email.split("@")[0], role: res.role || ROLES.SALES_USER };
      setPendingOtpUser(pending);
      try { localStorage.setItem(PENDING_OTP_KEY, JSON.stringify(pending)); } catch {}
      return { requireOtp: true };
    }

    setAuthTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
    const mapped = mapAuthResponse(res);
    persistUser(mapped);
    return { requireOtp: false, user: mapped };
  };

  /** POST /auth/register — creates a new workspace + owner account and signs in. */
  const register = async (details) => {
    const res = await authApi.register(details);
    setAuthTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
    const mapped = mapAuthResponse(res);
    persistUser(mapped);
    return { user: mapped };
  };

  const verifyOtp = async (otpCode) => {
    if (!otpCode || otpCode.length !== 6) throw new Error("Please enter a valid 6-digit code.");

    const email = pendingOtpUser?.email;
    if (!email) throw new Error("Session expired. Please login again.");

    const res = await authApi.verifyOtp(email, otpCode);
    setAuthTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
    const mapped = mapAuthResponse(res);
    persistUser(mapped);
    setPendingOtpUser(null);
    try { localStorage.removeItem(PENDING_OTP_KEY); } catch {}
    return { success: true, user: mapped };
  };

  const acceptInviteSession = useCallback((res) => {
    setAuthTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
    const mapped = mapAuthResponse(res);
    persistUser(mapped);
    return mapped;
  }, [persistUser]);

  const resendOtp = async () => {
    if (!pendingOtpUser?.email) throw new Error("No pending OTP session.");
    await authApi.resendOtp(pendingOtpUser.email);
    return { success: true };
  };

  const logout = useCallback(async () => {
    try { await authApi.logout(); } catch {}
    clearAuthTokens();
    persistUser(null);
    setPendingOtpUser(null);
    try { localStorage.removeItem(PENDING_OTP_KEY); } catch {}
  }, [persistUser]);

  const updateUser = useCallback((updates) => {
    setUser((prev) => {
      const updated = { ...prev, ...updates };
      try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(updated)); } catch {}
      return updated;
    });
  }, []);

  const switchDemoRole = () => {};

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading,
      pendingOtpUser,
      login,
      register,
      verifyOtp,
      resendOtp,
      acceptInviteSession,
      refreshSession,
      logout,
      updateUser,
      switchDemoRole,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
