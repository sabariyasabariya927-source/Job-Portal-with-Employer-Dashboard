import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import App from "./App";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";

beforeEach(() => {
  localStorage.clear();
});

test("renders login screen by default", () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: /welcome/i })).toBeInTheDocument();
  expect(screen.getByPlaceholderText(/enter email/i)).toBeInTheDocument();
  expect(screen.getByPlaceholderText(/enter password/i)).toBeInTheDocument();
});

test("ProtectedRoute redirects unauthenticated users to login", () => {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/admin-dashboard"]}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route
            path="/admin-dashboard"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <div>Admin Secret</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
  expect(screen.getByText("Login Page")).toBeInTheDocument();
  expect(screen.queryByText("Admin Secret")).not.toBeInTheDocument();
});

test("ProtectedRoute redirects wrong role to their own dashboard", () => {
  localStorage.setItem("token", "fake.jwt.token");
  localStorage.setItem("role", "JOBSEEKER");

  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/admin-dashboard"]}>
        <Routes>
          <Route path="/seeker-dashboard" element={<div>Seeker Home</div>} />
          <Route
            path="/admin-dashboard"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <div>Admin Secret</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
  expect(screen.getByText("Seeker Home")).toBeInTheDocument();
  expect(screen.queryByText("Admin Secret")).not.toBeInTheDocument();
});

test("ProtectedRoute renders protected view for authorized role", () => {
  localStorage.setItem("token", "fake.jwt.token");
  localStorage.setItem("role", "EMPLOYER");

  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/employer-dashboard"]}>
        <Routes>
          <Route
            path="/employer-dashboard"
            element={
              <ProtectedRoute allowedRoles={["EMPLOYER"]}>
                <div>Employer Home</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
  expect(screen.getByText("Employer Home")).toBeInTheDocument();
});
