import { act, render, screen } from "@testing-library/react";
import axios from "axios";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import API_BASE_URL from "../config/api";
import ProtectedRoute from "../components/ProtectedRoute";
import { AuthProvider, useAuth } from "./AuthContext";

function AuthProbe() {
  const { isAuthenticated, role, email, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="state">{isAuthenticated ? `${role}:${email}` : "GUEST"}</span>
      <button
        type="button"
        onClick={() =>
          login({
            token: "jwt-123",
            email: "admin@portal.test",
            role: "ADMIN",
            userId: 1
          })
        }
      >
        DoLogin
      </button>
      <button type="button" onClick={logout}>
        DoLogout
      </button>
    </div>
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe("AuthContext and ProtectedRoute RBAC", () => {
  test("login persists auth keys and logout clears all stored session keys", () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(screen.getByTestId("state")).toHaveTextContent("GUEST");

    act(() => {
      screen.getByText("DoLogin").click();
    });
    expect(screen.getByTestId("state")).toHaveTextContent("ADMIN:admin@portal.test");
    expect(localStorage.getItem("token")).toBe("jwt-123");
    expect(localStorage.getItem("isLoggedIn")).toBe("true");

    act(() => {
      screen.getByText("DoLogout").click();
    });
    expect(screen.getByTestId("state")).toHaveTextContent("GUEST");
    for (const key of ["token", "email", "role", "userId", "seekerID", "employerID", "isLoggedIn"]) {
      expect(localStorage.getItem(key)).toBeNull();
    }
  });

  test("ProtectedRoute enforces role isolation across Admin, Employer, and Job Seeker", () => {
    localStorage.setItem("token", "fake.jwt");
    localStorage.setItem("role", "EMPLOYER");

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/seeker-dashboard"]}>
          <Routes>
            <Route path="/employer-dashboard" element={<div>Employer Area</div>} />
            <Route
              path="/seeker-dashboard"
              element={
                <ProtectedRoute allowedRoles={["JOBSEEKER"]}>
                  <div>Seeker Area</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText("Employer Area")).toBeInTheDocument();
    expect(screen.queryByText("Seeker Area")).not.toBeInTheDocument();
  });

  test("Axios request interceptor attaches Bearer token only to backend API URLs", () => {
    localStorage.setItem("token", "bearer-xyz");
    const reqHandlers = axios.interceptors.request.handlers;
    const handler = reqHandlers[reqHandlers.length - 1].fulfilled;

    const apiCfg = handler({ url: `${API_BASE_URL}/api/jobs`, headers: {} });
    expect(apiCfg.headers.Authorization).toBe("Bearer bearer-xyz");

    const externalCfg = handler({ url: "https://evil.example/steal", headers: {} });
    expect(externalCfg.headers.Authorization).toBeUndefined();
  });

  test("Axios response interceptor clears session on 401 from protected endpoint only", async () => {
    localStorage.setItem("token", "expired-jwt");
    localStorage.setItem("role", "ADMIN");
    const resHandlers = axios.interceptors.response.handlers;
    const onRejected = resHandlers[resHandlers.length - 1].rejected;

    await expect(
      onRejected({
        response: { status: 401 },
        config: { url: `${API_BASE_URL}/api/users/login` }
      })
    ).rejects.toBeDefined();
    expect(localStorage.getItem("token")).toBe("expired-jwt");

    await expect(
      onRejected({
        response: { status: 401 },
        config: { url: `${API_BASE_URL}/api/users/me` }
      })
    ).rejects.toBeDefined();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("role")).toBeNull();
  });
});
