import React, { useEffect, useState } from "react";
import axios from "axios";
import Sidebar from "./Sidebar";
import API_BASE_URL from "./config/api";

function Users() {
  const [users, setUsers] = useState([]);
  const [statusMessage, setStatusMessage] = useState(null);
  const [verifyingId, setVerifyingId] = useState(null);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/users`
      );

      setUsers(response.data || []);
    } catch (error) {
      console.error("USER API ERROR:", error);
      setStatusMessage({ type: "error", text: "Unable to load users right now." });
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
        text: "Could not verify this account right now. Please try again."
      });
    } finally {
      setVerifyingId(null);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("email");
    localStorage.removeItem("role");
    localStorage.removeItem("userId");
    localStorage.removeItem("seekerID");
    localStorage.removeItem("employerID");
    localStorage.removeItem("isLoggedIn");

    window.location.href = "/login";
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#f5f7fa",
        fontFamily: "Arial, sans-serif"
      }}
    >
      {/* SIDEBAR */}
      <Sidebar
        activePage="Users"
        onLogout={handleLogout}
      />

      {/* MAIN AREA */}
      <div
        style={{
          marginLeft: "240px",
          minHeight: "100vh"
        }}
      >
        {/* HEADER */}
        <div
          style={{
            backgroundColor: "#ffffff",
            padding: "20px 30px",
            borderBottom: "1px solid #ddd"
          }}
        >
          <h1
            style={{
              margin: 0,
              color: "#17232d"
            }}
          >
            Users
          </h1>

          <p
            style={{
              margin: "5px 0 0",
              color: "#777"
            }}
          >
            Manage registered users
          </p>
        </div>

        {/* CONTENT */}
        <div style={{ padding: "30px" }}>
          {statusMessage && (
            <div
              role="status"
              style={{
                padding: "12px 16px",
                borderRadius: "8px",
                marginBottom: "20px",
                fontSize: "14px",
                backgroundColor: statusMessage.type === "success" ? "#e6f7ed" : "#fdecea",
                color: statusMessage.type === "success" ? "#146c43" : "#842029",
                border: `1px solid ${statusMessage.type === "success" ? "#badbcc" : "#f5c2c7"}`
              }}
            >
              {statusMessage.text}
            </div>
          )}
          {/* USER COUNT */}
          <div
            style={{
              backgroundColor: "#ffffff",
              padding: "25px",
              borderRadius: "10px",
              marginBottom: "30px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.08)"
            }}
          >
            <p
              style={{
                margin: 0,
                color: "#777"
              }}
            >
              👥 Total Registered Users
            </p>

            <h2
              style={{
                margin: "10px 0 0",
                fontSize: "32px"
              }}
            >
              {users.length}
            </h2>
          </div>

          {/* USERS TABLE */}
          <div
            style={{
              backgroundColor: "#ffffff",
              padding: "25px",
              borderRadius: "10px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.08)"
            }}
          >
            <h2 style={{ marginTop: 0 }}>
              👥 Registered Users
            </h2>

            <p style={{ color: "#777" }}>
              All users registered in JobPortal
            </p>

            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse"
                }}
              >
                <thead>
                  <tr
                    style={{
                      backgroundColor: "#f0f2f4"
                    }}
                  >
                    <th style={thStyle}>ID</th>
                    <th style={thStyle}>NAME</th>
                    <th style={thStyle}>EMAIL</th>
                    <th style={thStyle}>ROLE</th>
                    <th style={thStyle}>STATUS</th>
                    <th style={thStyle}>ACTION</th>
                  </tr>
                </thead>

                <tbody>
                  {users.length === 0 ? (
                    <tr>
                      <td
                        colSpan="6"
                        style={{
                          padding: "30px",
                          textAlign: "center",
                          color: "#777"
                        }}
                      >
                        No users found
                      </td>
                    </tr>
                  ) : (
                    users.map((user) => (
                      <tr key={user.id}>
                        <td style={tdStyle}>
                          #{user.id}
                        </td>

                        <td style={tdStyle}>
                          <strong>
                            {user.name}
                          </strong>
                        </td>

                        <td style={tdStyle}>
                          {user.email}
                        </td>

                        <td style={tdStyle}>
                          <span
                            style={{
                              backgroundColor:
                                "#e8f0fe",
                              color: "#3157a4",
                              padding: "6px 12px",
                              borderRadius: "15px",
                              fontSize: "13px",
                              fontWeight: "bold"
                            }}
                          >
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
                              onClick={() => handleVerifyUser(user)}
                              disabled={verifyingId === user.id}
                              style={{
                                backgroundColor: "#087f75",
                                color: "white",
                                border: "none",
                                padding: "6px 12px",
                                borderRadius: "5px",
                                cursor: "pointer",
                                fontSize: "12px",
                                fontWeight: "600"
                              }}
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

const thStyle = {
  padding: "14px",
  textAlign: "left",
  borderBottom: "1px solid #ddd",
  fontSize: "13px"
};

const tdStyle = {
  padding: "14px",
  borderBottom: "1px solid #eee"
};

export default Users;
