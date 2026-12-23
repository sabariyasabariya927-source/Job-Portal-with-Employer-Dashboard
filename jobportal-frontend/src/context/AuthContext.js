import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

const AuthContext = createContext(null);

const readStoredAuth = () => ({
  token: localStorage.getItem("token") || "",
  email: localStorage.getItem("email") || "",
  role: (localStorage.getItem("role") || "").toUpperCase(),
  userId: localStorage.getItem("userId") || "",
  seekerID: localStorage.getItem("seekerID") || "",
  employerID: localStorage.getItem("employerID") || ""
});

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStoredAuth);

  const login = useCallback((data) => {
    const role = (data.role || "").toUpperCase();
    const token = data.token || "";
    const email = data.email || "";
    const userId = data.userId != null ? String(data.userId) : "";
    const seekerID = data.seekerID != null ? String(data.seekerID) : "";
    const employerID = data.employerID != null ? String(data.employerID) : "";

    localStorage.setItem("token", token);
    localStorage.setItem("email", email);
    localStorage.setItem("role", role);
    localStorage.setItem("userId", userId);
    localStorage.setItem("seekerID", seekerID);
    localStorage.setItem("employerID", employerID);
    localStorage.setItem("isLoggedIn", "true");

    setAuth({ token, email, role, userId, seekerID, employerID });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("email");
    localStorage.removeItem("role");
    localStorage.removeItem("userId");
    localStorage.removeItem("seekerID");
    localStorage.removeItem("employerID");
    localStorage.removeItem("isLoggedIn");
    setAuth({ token: "", email: "", role: "", userId: "", seekerID: "", employerID: "" });
  }, []);

  const value = useMemo(
    () => ({
      ...auth,
      isAuthenticated: Boolean(auth.token && auth.role),
      login,
      logout
    }),
    [auth, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
