import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import InlineBanner from "./components/InlineBanner";
import { useAuth } from "./context/AuthContext";
import { extractErrorMessage } from "./utils/formatters";
import API_BASE_URL from "./config/api";
import "./AdminPages.css";

function BreakdownBars({ title, rows, total, color }) {
  return (
    <div style={cardStyle}>
      <h3 style={{ marginTop: 0 }}>{title}</h3>
      {rows.length === 0 ? (
        <p style={{ color: "#64748b", margin: 0 }}>No data available yet.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {rows.map((row) => {
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
            return (
              <div key={row.label}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", marginBottom: "5px" }}>
                  <span>{row.label}</span>
                  <strong>{row.count} ({pct}%)</strong>
                </div>
                <div className="admin-bar-track">
                  <div className="admin-bar-fill" style={{ width: `${pct}%`, backgroundColor: row.color || color }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Reports() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [banner, setBanner] = useState(null);

  const fetchReports = async () => {
    try {
      const [usersRes, jobsRes, applicationsRes, companiesRes, categoriesRes] =
        await Promise.all([
          axios.get(`${API_BASE_URL}/api/users`),
          axios.get(`${API_BASE_URL}/api/jobs`),
          axios.get(`${API_BASE_URL}/api/applications`),
          axios.get(`${API_BASE_URL}/api/companies`),
          axios.get(`${API_BASE_URL}/api/categories`)
        ]);

      setUsers(usersRes.data || []);
      setJobs(jobsRes.data || []);
      setApplications(applicationsRes.data || []);
      setCompanies(companiesRes.data || []);
      setCategories(categoriesRes.data || []);
    } catch (error) {
      console.error("REPORT API ERROR:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Unable to load reports right now.")
      });
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const countBy = (items, keyFn) => {
    const map = new Map();
    items.forEach((item) => {
      const key = keyFn(item);
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries()).map(([label, count]) => ({ label, count }));
  };

  const roleRows = [
    { label: "Admin", count: users.filter((u) => String(u.role).toUpperCase() === "ADMIN").length, color: "#3157a4" },
    { label: "Employer", count: users.filter((u) => String(u.role).toUpperCase() === "EMPLOYER").length, color: "#087f75" },
    { label: "Job Seeker", count: users.filter((u) => String(u.role).toUpperCase() === "JOBSEEKER").length, color: "#6f42c1" }
  ];

  const verificationRows = [
    { label: "Verified", count: users.filter((u) => Boolean(u.verified)).length, color: "#198754" },
    { label: "Pending Verification", count: users.filter((u) => !u.verified).length, color: "#d97706" }
  ];

  const appStatusRows = [
    { label: "Applied", count: applications.filter((a) => String(a.status || "Applied").toLowerCase() === "applied").length, color: "#3157a4" },
    { label: "Under Review", count: applications.filter((a) => String(a.status).toLowerCase() === "under review").length, color: "#d97706" },
    { label: "Shortlisted", count: applications.filter((a) => String(a.status).toLowerCase() === "shortlisted").length, color: "#0284c7" },
    { label: "Selected", count: applications.filter((a) => String(a.status).toLowerCase() === "selected").length, color: "#198754" },
    { label: "Rejected", count: applications.filter((a) => String(a.status).toLowerCase() === "rejected").length, color: "#dc3545" }
  ];

  const jobTypeRows = countBy(jobs, (j) => j.jobType || "Not Specified");
  const categoryRows = countBy(jobs, (j) => {
    const cat = categories.find((c) => String(c.categoryID) === String(j.categoryID));
    return cat ? cat.categoryName : "Uncategorized";
  });

  const handleExportCsv = () => {
    const lines = [
      ["Metric", "Count"],
      ["Total Users", users.length],
      ["Verified Users", verificationRows[0].count],
      ["Pending Users", verificationRows[1].count],
      ["Total Jobs", jobs.length],
      ["Total Applications", applications.length],
      ["Total Companies", companies.length],
      ["Total Categories", categories.length],
      ...roleRows.map((r) => [`Role: ${r.label}`, r.count]),
      ...appStatusRows.map((r) => [`Application Status: ${r.label}`, r.count])
    ];
    const csv = lines.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "jobportal-report.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f5f7fa", fontFamily: "Arial, sans-serif" }}>
      <Sidebar activePage="Reports" onLogout={handleLogout} />

      <div className="admin-main">
        <div
          className="admin-header-bar"
          style={{
            backgroundColor: "#ffffff",
            padding: "20px 30px",
            borderBottom: "1px solid #ddd",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px"
          }}
        >
          <div>
            <h1 style={{ margin: 0, color: "#17232d" }}>Reports &amp; Analytics</h1>
            <p style={{ margin: "5px 0 0", color: "#777" }}>JobPortal live system statistics and breakdowns</p>
          </div>
          <button type="button" className="admin-btn admin-btn-success" onClick={handleExportCsv}>
            ⬇ Export CSV
          </button>
        </div>

        <div className="admin-page-content" style={{ padding: "30px" }}>
          <InlineBanner banner={banner} onDismiss={() => setBanner(null)} />

          <div className="admin-stats-grid">
            <div style={cardStyle}>
              <p style={labelStyle}>👥 Total Users</p>
              <h2 style={numberStyle}>{users.length}</h2>
            </div>
            <div style={cardStyle}>
              <p style={labelStyle}>💼 Total Jobs</p>
              <h2 style={numberStyle}>{jobs.length}</h2>
            </div>
            <div style={cardStyle}>
              <p style={labelStyle}>📄 Applications</p>
              <h2 style={numberStyle}>{applications.length}</h2>
            </div>
            <div style={cardStyle}>
              <p style={labelStyle}>🏢 Companies</p>
              <h2 style={numberStyle}>{companies.length}</h2>
            </div>
          </div>

          <div className="admin-two-col">
            <BreakdownBars title="Users by Role" rows={roleRows} total={users.length} color="#3157a4" />
            <BreakdownBars title="Email Verification Status" rows={verificationRows} total={users.length} color="#198754" />
          </div>

          <div className="admin-two-col">
            <BreakdownBars title="Applications by Status" rows={appStatusRows} total={applications.length} color="#0d6efd" />
            <BreakdownBars title="Jobs by Type" rows={jobTypeRows} total={jobs.length} color="#087f75" />
          </div>

          <BreakdownBars title="Jobs by Category" rows={categoryRows} total={jobs.length} color="#6f42c1" />
        </div>
      </div>
    </div>
  );
}

const cardStyle = { backgroundColor: "#ffffff", padding: "25px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" };
const labelStyle = { margin: 0, color: "#777" };
const numberStyle = { margin: "10px 0 0", fontSize: "32px" };

export default Reports;
