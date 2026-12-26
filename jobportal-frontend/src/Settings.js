import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import InlineBanner from "./components/InlineBanner";
import { useAuth } from "./context/AuthContext";
import { extractErrorMessage } from "./utils/formatters";
import API_BASE_URL from "./config/api";
import "./AdminPages.css";

function Settings() {
  const navigate = useNavigate();
  const { email, role, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [banner, setBanner] = useState(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/users/me`);
        setProfile(res.data || null);
      } catch (error) {
        console.error("SETTINGS PROFILE ERROR:", error);
      }
    };
    loadProfile();
  }, []);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setBanner(null);

    if (newPassword.length < 8) {
      setBanner({ type: "warning", text: "New password must be at least 8 characters long." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setBanner({ type: "warning", text: "New passwords do not match." });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/api/users/change-password`, {
        currentPassword,
        newPassword
      });
      setBanner({ type: "success", text: res.data?.message || "Password updated successfully." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not update password right now.")
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f5f7fa", fontFamily: "Arial, sans-serif" }}>
      <Sidebar activePage="Settings" onLogout={handleLogout} />

      <div className="admin-main">
        <div style={{ backgroundColor: "#ffffff", padding: "20px 30px", borderBottom: "1px solid #ddd" }}>
          <h1 style={{ margin: 0, color: "#17232d" }}>Settings</h1>
          <p style={{ margin: "5px 0 0", color: "#777" }}>Manage administrator account settings</p>
        </div>

        <div className="admin-page-content" style={{ padding: "30px" }}>
          <InlineBanner banner={banner} onDismiss={() => setBanner(null)} />

          <div style={cardStyle}>
            <h2 style={{ marginTop: 0 }}>👤 Administrator Profile</h2>
            <div style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: "15px", marginTop: "18px" }}>
              <strong>Name</strong>
              <span>{profile?.name || "Administrator"}</span>

              <strong>Email</strong>
              <span>{profile?.email || email || "Not available"}</span>

              <strong>Role</strong>
              <span><span style={roleStyle}>{profile?.role || role || "ADMIN"}</span></span>

              <strong>Verification</strong>
              <span>
                <span style={profile?.verified === false ? pendingStyle : activeStyle}>
                  {profile?.verified === false ? "Pending" : "Verified"}
                </span>
              </span>
            </div>
          </div>

          <div style={cardStyle}>
            <h2 style={{ marginTop: 0 }}>🔑 Change Password</h2>
            <form onSubmit={handleChangePassword} style={{ maxWidth: "460px", display: "flex", flexDirection: "column", gap: "12px" }}>
              <input
                type="password"
                className="admin-input"
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <input
                type="password"
                className="admin-input"
                placeholder="New password (min 8 characters)"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <input
                type="password"
                className="admin-input"
                placeholder="Confirm new password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <div>
                <button type="submit" className="admin-btn admin-btn-primary" disabled={savingPassword}>
                  {savingPassword ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>

          <div style={cardStyle}>
            <h2 style={{ marginTop: 0 }}>🔐 Session</h2>
            <p style={{ color: "#777" }}>Sign out from your administrator session on this device.</p>
            <button type="button" className="admin-btn admin-btn-danger" onClick={handleLogout}>
              🚪 Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const cardStyle = { backgroundColor: "#ffffff", padding: "25px", borderRadius: "10px", marginBottom: "24px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" };
const roleStyle = { backgroundColor: "#e8f0fe", color: "#3157a4", padding: "6px 12px", borderRadius: "15px", fontSize: "13px", fontWeight: "bold" };
const activeStyle = { backgroundColor: "#d9f5e5", color: "#198754", padding: "6px 12px", borderRadius: "20px", fontSize: "13px", fontWeight: "bold" };
const pendingStyle = { backgroundColor: "#fff3cd", color: "#856404", padding: "6px 12px", borderRadius: "20px", fontSize: "13px", fontWeight: "bold" };

export default Settings;
