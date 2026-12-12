import { apiRequest, setAuthTokens, clearAuthTokens } from "./client";

export const authApi = {
  // POST /auth/login — returns { requireOtp, accessToken, ... }
  login: (email, password) =>
    apiRequest("/auth/login", { method: "POST", body: { email, password } }),

  // POST /auth/verify-otp — returns full AuthResponse with tokens
  verifyOtp: (email, otp) =>
    apiRequest("/auth/verify-otp", { method: "POST", body: { email, otp } }),

  // POST /auth/refresh
  refresh: (refreshToken) =>
    apiRequest("/auth/refresh", { method: "POST", body: { refreshToken } }),

  // POST /auth/register — creates a workspace and its first admin; returns tokens
  register: ({ companyName, fullName, email, phone, password }) =>
    apiRequest("/auth/register", { method: "POST", body: { companyName, fullName, email, phone, password } }),

  // POST /auth/forgot-password
  forgotPassword: (email) =>
    apiRequest("/auth/forgot-password", { method: "POST", body: { email } }),

  // POST /auth/resend-otp
  resendOtp: (email) =>
    apiRequest("/auth/resend-otp", { method: "POST", body: { email } }),

  // POST /auth/reset-password
  resetPassword: (token, newPassword) =>
    apiRequest("/auth/reset-password", { method: "POST", body: { token, newPassword } }),

  // GET /auth/invite?token=...
  resolveInvite: (token) =>
    apiRequest("/auth/invite", { query: { token } }),

  // POST /auth/invite/accept
  acceptInvite: (token, password) =>
    apiRequest("/auth/invite/accept", { method: "POST", body: { token, password } }),

  // GET /auth/me
  me: () => apiRequest("/auth/me"),

  // PUT /auth/me
  updateProfile: (data) =>
    apiRequest("/auth/me", { method: "PUT", body: data }),

  // POST /auth/logout
  logout: () => apiRequest("/auth/logout", { method: "POST" }),

  // Helpers
  saveTokens: setAuthTokens,
  clearTokens: clearAuthTokens,
};
