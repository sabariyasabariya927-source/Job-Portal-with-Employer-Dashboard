import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function getDashboardForRole(role) {
  if (role === "ADMIN") return "/admin-dashboard";
  if (role === "EMPLOYER") return "/employer-dashboard";
  if (role === "JOBSEEKER" || role === "JOB_SEEKER") return "/seeker-dashboard";
  return "/login";
}

function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const normalizedRole = role === "JOB_SEEKER" ? "JOBSEEKER" : role;
  if (allowedRoles && !allowedRoles.includes(normalizedRole)) {
    return <Navigate to={getDashboardForRole(normalizedRole)} replace />;
  }

  return children;
}

export default ProtectedRoute;
