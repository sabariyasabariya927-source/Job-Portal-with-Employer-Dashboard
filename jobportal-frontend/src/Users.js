import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import InlineBanner from "./components/InlineBanner";
import { useAuth } from "./context/AuthContext";
import { extractErrorMessage } from "./utils/formatters";
import API_BASE_URL from "./config/api";
import "./AdminPages.css";

function Users() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [statusMessage, setStatusMessage] = useState(null);
  const [verifyingId, setVerifyingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState("");

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/users`);
      setUsers(response.data || []);
    } catch (error) {
      console.error("USER API ERROR:", error);
      setStatusMessage({
        type: "error",
        text: extractErrorMessage(error, "Unable to load users right now.")
      });
    }
  };

  const handleVerifyUser = async (user) => {
    if (!window.confirm(`Verify account for ${user.email}?`)) return;
    setVerifyingId(user.id);
    setStatusMessage(null);
    try {
      await axios.patch(`${API_BASE_URL}/api/users/${user.id}/verify`);
      setStatusMessage({
        type: "success",
        text: `${user.email} is now verified and can log in.`
      });
      await fetchUsers();
    } catch (error) {
      setStatusMessage({
        type: "error",
        text: extractErrorMessage(error, "Could not verify this account right now. Please try again.")
      });
    } finally {
      setVerifyingId(null);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const verifiedCount = users.filter((u) => Boolean(u.verified)).length;
  const pendingCount = users.length - verifiedCount;
  const employerCount = users.filter((u) => String(u.role).toUpperCase() === "EMPLOYER").length;
  const seekerCount = users.filter((u) => String(u.role).toUpperCase() === "JOBSEEKER").length;

  const filteredUsers = users.filter((user) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      String(user.name || "").toLowerCase().includes(q) ||
      String(user.email || "").toLowerCase().includes(q);
    const matchesRole =
      !roleFilter || String(user.role || "").toUpperCase() === roleFilter;
    const matchesVerified =
      !verifiedFilter ||
      (verifiedFilter === "verified" ? Boolean(user.verified) : !user.verified);
    return matchesQuery && matchesRole && matchesVerified;
  });

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f5f7fa", fontFamily: "Arial, sans-serif" }}>
      <Sidebar activePage="Users" onLogout={handleLogout} />

      <div className="admin-main">
        <div style={{ backgroundColor: "#ffffff", padding: "20px 30px", borderBottom: "1px solid #ddd" }}>
          <h1 style={{ margin: 0, color: "#17232d" }}>Users</h1>
          <p style={{ margin: "5px 0 0", color: "#777" }}>Manage and verify registered users</p>
        </div>

        <div className="admin-page-content" style={{ padding: "30px" }}>
          <InlineBanner banner={statusMessage} onDismiss={() => setStatusMessage(null)} />

          <div className="admin-stats-grid">
            <div style={cardStyle}>
              <p style={labelStyle}>👥 Total Users</p>
              <h2 style={numberStyle}>{users.length}</h2>
            </div>
            <div style={cardStyle}>
              <p style={labelStyle}>✅ Verified</p>
              <h2 style={numberStyle}>{verifiedCount}</h2>
            </div>
            <div style={cardStyle}>
              <p style={labelStyle}>⏳ Pending Verification</p>
              <h2 style={numberStyle}>{pendingCount}</h2>
            </div>
            <div style={cardStyle}>
              <p style={labelStyle}>💼 Employers / Seekers</p>
              <h2 style={numberStyle}>{employerCount} / {seekerCount}</h2>
            </div>
          </div>

          <div style={panelStyle}>
            <h2 style={{ marginTop: 0 }}>👥 Registered Users</h2>

            <div className="admin-toolbar">
              <input
                type="text"
                className="admin-input"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search users"
              />
              <select
                className="admin-select"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filter by role"
              >
                <option value="">All Roles</option>
                <option value="ADMIN">Admin</option>
                <option value="EMPLOYER">Employer</option>
                <option value="JOBSEEKER">Job Seeker</option>
              </select>
              <select
                className="admin-select"
                value={verifiedFilter}
                onChange={(e) => setVerifiedFilter(e.target.value)}
                aria-label="Filter by verification status"
              >
                <option value="">All Statuses</option>
                <option value="verified">Verified</option>
                <option value="pending">Pending</option>
              </select>
              {(searchQuery || roleFilter || verifiedFilter) && (
                <button
                  type="button"
                  className="admin-btn admin-btn-muted"
                  onClick={() => {
                    setSearchQuery("");
                    setRoleFilter("");
                    setVerifiedFilter("");
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ backgroundColor: "#f0f2f4" }}>
                    <th style={thStyle}>ID</th>
                    <th style={thStyle}>NAME</th>
                    <th style={thStyle}>EMAIL</th>
                    <th style={thStyle}>ROLE</th>
                    <th style={thStyle}>STATUS</th>
                    <th style={thStyle}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ padding: "30px", textAlign: "center", color: "#777" }}>
                        No matching users found
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((user) => (
                      <tr key={user.id}>
                        <td style={tdStyle}>#{user.id}</td>
                        <td style={tdStyle}><strong>{user.name}</strong></td>
                        <td style={tdStyle}>{user.email}</td>
                        <td style={tdStyle}>
                          <span style={{ backgroundColor: "#e8f0fe", color: "#3157a4", padding: "6px 12px", borderRadius: "15px", fontSize: "13px", fontWeight: "bold" }}>
                            {user.role}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              backgroundColor: user.verified ? "#d9f5e5" : "#fff3cd",
                              color: user.verified ? "#198754" : "#856404",
                              padding: "6px 12px",
                              borderRadius: "20px",
                              fontSize: "13px",
                              fontWeight: "bold"
                            }}
                          >
                            {user.verified ? "Verified" : "Pending"}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          {user.verified ? (
                            <span style={{ color: "#64748b", fontSize: "13px" }}>—</span>
                          ) : (
                            <button
                              type="button"
                              className="admin-btn admin-btn-success"
                              onClick={() => handleVerifyUser(user)}
                              disabled={verifyingId === user.id}
                            >
                              {verifyingId === user.id ? "Verifying..." : "Verify"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const cardStyle = { backgroundColor: "#ffffff", padding: "22px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" };
const labelStyle = { margin: 0, color: "#777", fontSize: "14px" };
const numberStyle = { margin: "10px 0 0", fontSize: "28px", color: "#17232d" };
const panelStyle = { backgroundColor: "#ffffff", padding: "25px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" };
const thStyle = { padding: "14px", textAlign: "left", borderBottom: "1px solid #ddd", fontSize: "13px" };
const tdStyle = { padding: "14px", borderBottom: "1px solid #eee" };

export default Users;
