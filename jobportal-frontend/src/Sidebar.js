import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import "./AdminLayout.css";

function Sidebar({ activePage = "Dashboard", onLogout }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const menuItems = [
    { name: "Dashboard", icon: "🏠", path: "/admin-dashboard" },
    { name: "Users", icon: "👥", path: "/users" },
    { name: "Jobs", icon: "💼", path: "/jobs" },
    { name: "Applications", icon: "📄", path: "/applications" },
    { name: "Companies", icon: "🏢", path: "/companies" },
    { name: "Reports", icon: "📊", path: "/reports" },
    { name: "Settings", icon: "⚙️", path: "/settings" }
  ];

  const handleMenuClick = (item) => {
    setMobileOpen(false);
    navigate(item.path);
  };

  const handleLogout = () => {
    setMobileOpen(false);
    if (typeof onLogout === "function") {
      onLogout();
      return;
    }
    logout();
    navigate("/login");
  };

  return (
    <>
      <div className="admin-mobile-bar">
        <span style={{ fontWeight: "bold", fontSize: "16px" }}>
          💼 JobPortal Admin
        </span>
        <button
          type="button"
          className="admin-mobile-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          ☰
        </button>
      </div>

      <div
        className={`admin-sidebar-backdrop ${mobileOpen ? "open" : ""}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside className={`admin-sidebar ${mobileOpen ? "open" : ""}`}>
        {/* Logo */}
        <div
          style={{
            padding: "20px",
            borderBottom: "1px solid #2d3d4b",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between"
          }}
        >
          <div>
            <h2 style={{ margin: 0 }}>
              💼 JobPortal
            </h2>

            <p
              style={{
                margin: "5px 0 0",
                fontSize: "12px",
                color: "#b8c1c8"
              }}
            >
              Administration Panel
            </p>
          </div>

          <button
            type="button"
            className="admin-sidebar-close"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
          >
            ✕
          </button>
        </div>

        {/* Admin */}
        <div
          style={{
            padding: "15px",
            borderBottom: "1px solid #2d3d4b"
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                backgroundColor: "#5b4be7",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginRight: "10px"
              }}
            >
              👤
            </div>

            <div>
              <strong style={{ fontSize: "13px" }}>
                Administrator
              </strong>

              <div
                style={{
                  fontSize: "11px",
                  color: "#65d68a"
                }}
              >
                ● Online
              </div>
            </div>
          </div>
        </div>

        {/* Menu */}
        <nav style={{ padding: "20px 10px" }} aria-label="Admin navigation">
          <p
            style={{
              fontSize: "10px",
              color: "#71808c",
              fontWeight: "bold",
              margin: "0 0 10px 5px"
            }}
          >
            MAIN MENU
          </p>

          {menuItems.map((item) => (
            <div
              key={item.name}
              role="button"
              tabIndex={0}
              onClick={() => handleMenuClick(item)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleMenuClick(item);
                }
              }}
              style={{
                padding: "10px 12px",
                marginBottom: "5px",
                borderRadius: "6px",
                cursor: "pointer",
                backgroundColor:
                  activePage === item.name
                    ? "#2d3d4b"
                    : "transparent",
                color:
                  activePage === item.name
                    ? "white"
                    : "#b8c1c8",
                fontWeight:
                  activePage === item.name
                    ? "bold"
                    : "normal",
                transition: "0.2s",
                display: "flex",
                alignItems: "center"
              }}
            >
              <span
                style={{
                  marginRight: "12px",
                  fontSize: "15px"
                }}
              >
                {item.icon}
              </span>

              <span>{item.name}</span>
            </div>
          ))}
        </nav>

        {/* Logout */}
        <div
          style={{
            marginTop: "auto",
            padding: "15px"
          }}
        >
          <button
            type="button"
            onClick={handleLogout}
            style={{
              width: "100%",
              padding: "10px",
              border: "none",
              borderRadius: "6px",
              backgroundColor: "#dc3545",
              color: "white",
              cursor: "pointer",
              fontWeight: "bold"
            }}
          >
            🚪 Logout
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
