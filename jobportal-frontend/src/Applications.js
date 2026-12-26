import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import InlineBanner from "./components/InlineBanner";
import { useAuth } from "./context/AuthContext";
import { extractErrorMessage, formatDate, getStatusBadgeStyle } from "./utils/formatters";
import API_BASE_URL from "./config/api";
import "./AdminPages.css";

function Applications() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [applications, setApplications] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [users, setUsers] = useState([]);
  const [jobSeekers, setJobSeekers] = useState([]);
  const [banner, setBanner] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const fetchData = async () => {
    try {
      const [applicationsRes, jobsRes, usersRes, jobSeekersRes] =
        await Promise.all([
          axios.get(`${API_BASE_URL}/api/applications`),
          axios.get(`${API_BASE_URL}/api/jobs`),
          axios.get(`${API_BASE_URL}/api/users`),
          axios.get(`${API_BASE_URL}/api/jobseekers`)
        ]);

      setApplications(applicationsRes.data || []);
      setJobs(jobsRes.data || []);
      setUsers(usersRes.data || []);
      setJobSeekers(jobSeekersRes.data || []);
    } catch (error) {
      console.error("APPLICATION API ERROR:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Unable to load applications right now.")
      });
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getJobTitle = (jobID) => {
    const job = jobs.find((item) => String(item.jobID) === String(jobID));
    return job ? job.title : "Unknown Job";
  };

  const getSeekerName = (seekerID) => {
    const seeker = jobSeekers.find((item) => String(item.seekerID) === String(seekerID));
    if (!seeker) return "Unknown User";
    if (seeker.fullName) return seeker.fullName;
    const linkedUser = users.find((user) => String(user.id) === String(seeker.userID));
    return linkedUser?.name || seeker.email || "Unknown User";
  };

  const handleStatusChange = async (applicationID, status) => {
    setBanner(null);
    try {
      await axios.patch(
        `${API_BASE_URL}/api/applications/${applicationID}/status`,
        status,
        { headers: { "Content-Type": "text/plain" } }
      );
      setApplications((prev) =>
        prev.map((app) =>
          String(app.applicationID) === String(applicationID) ? { ...app, status } : app
        )
      );
      setBanner({ type: "success", text: `Application #${applicationID} status updated to ${status}.` });
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Failed to update application status.")
      });
    }
  };

  const handleDelete = async (applicationID) => {
    if (!window.confirm("Delete this application?")) return;
    setBanner(null);

    try {
      await axios.delete(`${API_BASE_URL}/api/applications/${applicationID}`);
      setBanner({ type: "success", text: "Application deleted successfully!" });
      setApplications((prev) =>
        prev.filter((app) => String(app.applicationID) !== String(applicationID))
      );
    } catch (error) {
      console.error("DELETE ERROR:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Failed to delete application.")
      });
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const filteredApplications = applications.filter((app) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      getJobTitle(app.jobID).toLowerCase().includes(q) ||
      getSeekerName(app.seekerID).toLowerCase().includes(q) ||
      String(app.applicationID).includes(q);
    const matchesStatus =
      !statusFilter ||
      String(app.status || "Applied").toLowerCase() === statusFilter.toLowerCase();
    return matchesQuery && matchesStatus;
  });

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f5f7fa", fontFamily: "Arial, sans-serif" }}>
      <Sidebar activePage="Applications" onLogout={handleLogout} />

      <div className="admin-main">
        <div style={{ backgroundColor: "#ffffff", padding: "20px 30px", borderBottom: "1px solid #ddd" }}>
          <h1 style={{ margin: 0, color: "#17232d" }}>Applications</h1>
          <p style={{ margin: "5px 0 0", color: "#777" }}>Manage job applications and statuses</p>
        </div>

        <div className="admin-page-content" style={{ padding: "30px" }}>
          <InlineBanner banner={banner} onDismiss={() => setBanner(null)} />

          <div style={{ backgroundColor: "#ffffff", padding: "25px", borderRadius: "10px", marginBottom: "24px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" }}>
            <p style={{ margin: 0, color: "#777" }}>📄 Total Applications</p>
            <h2 style={{ margin: "10px 0 0", fontSize: "32px" }}>{applications.length}</h2>
          </div>

          <div style={{ backgroundColor: "#ffffff", padding: "25px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" }}>
            <h2 style={{ marginTop: 0 }}>📄 Job Applications</h2>

            <div className="admin-toolbar">
              <input
                type="text"
                className="admin-input"
                placeholder="Search by job title, applicant, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search applications"
              />
              <select
                className="admin-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
              >
                <option value="">All Statuses</option>
                <option value="Applied">Applied</option>
                <option value="Under Review">Under Review</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
              </select>
              {(searchQuery || statusFilter) && (
                <button
                  type="button"
                  className="admin-btn admin-btn-muted"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("");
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
                    <th style={thStyle}>JOB</th>
                    <th style={thStyle}>SEEKER</th>
                    <th style={thStyle}>RESUME ID</th>
                    <th style={thStyle}>STATUS</th>
                    <th style={thStyle}>APPLIED DATE</th>
                    <th style={thStyle}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApplications.length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ padding: "30px", textAlign: "center", color: "#777" }}>
                        No applications found
                      </td>
                    </tr>
                  ) : (
                    filteredApplications.map((app) => (
                      <tr key={app.applicationID}>
                        <td style={tdStyle}>#{app.applicationID}</td>
                        <td style={tdStyle}><strong>{getJobTitle(app.jobID)}</strong></td>
                        <td style={tdStyle}>{getSeekerName(app.seekerID)}</td>
                        <td style={tdStyle}>{app.resumeID != null ? `#${app.resumeID}` : "—"}</td>
                        <td style={tdStyle}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <span
                              style={{
                                ...getStatusBadgeStyle(app.status),
                                padding: "6px 12px",
                                borderRadius: "15px",
                                fontSize: "13px",
                                fontWeight: "bold"
                              }}
                            >
                              {app.status || "Applied"}
                            </span>
                            <select
                              aria-label={`Change status for application ${app.applicationID}`}
                              className="admin-select"
                              style={{ padding: "6px 8px", fontSize: "13px" }}
                              value={app.status || "Applied"}
                              onChange={(e) => handleStatusChange(app.applicationID, e.target.value)}
                            >
                              <option value="Applied">Applied</option>
                              <option value="Under Review">Under Review</option>
                              <option value="Shortlisted">Shortlisted</option>
                              <option value="Selected">Selected</option>
                              <option value="Rejected">Rejected</option>
                            </select>
                          </div>
                        </td>
                        <td style={tdStyle}>{formatDate(app.appliedDate)}</td>
                        <td style={tdStyle}>
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger"
                            onClick={() => handleDelete(app.applicationID)}
                          >
                            🗑️ Delete
                          </button>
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

const thStyle = { padding: "14px", textAlign: "left", borderBottom: "1px solid #ddd", fontSize: "13px" };
const tdStyle = { padding: "14px", borderBottom: "1px solid #eee" };

export default Applications;
