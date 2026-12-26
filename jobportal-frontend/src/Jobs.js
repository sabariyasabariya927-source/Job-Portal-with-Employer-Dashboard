import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import InlineBanner from "./components/InlineBanner";
import { useAuth } from "./context/AuthContext";
import { extractErrorMessage } from "./utils/formatters";
import API_BASE_URL from "./config/api";
import "./AdminPages.css";

function Jobs() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [banner, setBanner] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [jobTypeFilter, setJobTypeFilter] = useState("");
  const [editingJob, setEditingJob] = useState(null);

  const fetchData = async () => {
    try {
      const [jobsRes, categoriesRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/jobs`),
        axios.get(`${API_BASE_URL}/api/categories`)
      ]);
      setJobs(jobsRes.data || []);
      setCategories(categoriesRes.data || []);
    } catch (error) {
      console.error("JOB API ERROR:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Unable to load jobs right now.")
      });
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const getCategoryName = (categoryID) => {
    const cat = categories.find((c) => String(c.categoryID) === String(categoryID));
    return cat ? cat.categoryName : "Uncategorized";
  };

  const handleSaveJob = async (e) => {
    e.preventDefault();
    if (!editingJob) return;
    setBanner(null);

    const numericSalary = editingJob.salary !== "" && editingJob.salary != null ? Number(editingJob.salary) : null;
    if (numericSalary != null && (!Number.isFinite(numericSalary) || numericSalary < 0)) {
      setBanner({ type: "warning", text: "Salary must be a valid non-negative number." });
      return;
    }

    try {
      await axios.put(`${API_BASE_URL}/api/jobs/${editingJob.jobID}`, {
        title: String(editingJob.title || "").trim(),
        description: String(editingJob.description || "").trim(),
        location: String(editingJob.location || "").trim(),
        salary: numericSalary,
        jobType: editingJob.jobType || "",
        categoryID: editingJob.categoryID ? Number(editingJob.categoryID) : null
      });
      setBanner({ type: "success", text: `Job #${editingJob.jobID} updated successfully.` });
      setEditingJob(null);
      await fetchData();
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Failed to update job posting.")
      });
    }
  };

  const handleDeleteJob = async (jobID) => {
    if (!window.confirm(`Delete job posting #${jobID}?`)) return;
    setBanner(null);
    try {
      await axios.delete(`${API_BASE_URL}/api/jobs/${jobID}`);
      setBanner({ type: "success", text: `Job #${jobID} deleted successfully.` });
      setJobs((prev) => prev.filter((j) => String(j.jobID) !== String(jobID)));
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Failed to delete job posting. It may have existing applications.")
      });
    }
  };

  const filteredJobs = jobs.filter((job) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      String(job.title || "").toLowerCase().includes(q) ||
      String(job.location || "").toLowerCase().includes(q) ||
      String(job.description || "").toLowerCase().includes(q);
    const matchesType =
      !jobTypeFilter ||
      String(job.jobType || "").toLowerCase() === jobTypeFilter.toLowerCase();
    return matchesQuery && matchesType;
  });

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f5f7fa", fontFamily: "Arial, sans-serif" }}>
      <Sidebar activePage="Jobs" onLogout={handleLogout} />

      <div className="admin-main">
        <div style={{ backgroundColor: "#ffffff", padding: "20px 30px", borderBottom: "1px solid #ddd" }}>
          <h1 style={{ margin: 0, color: "#17232d" }}>Jobs</h1>
          <p style={{ margin: "5px 0 0", color: "#777" }}>Manage available job postings</p>
        </div>

        <div className="admin-page-content" style={{ padding: "30px" }}>
          <InlineBanner banner={banner} onDismiss={() => setBanner(null)} />

          <div style={{ backgroundColor: "#ffffff", padding: "25px", borderRadius: "10px", marginBottom: "24px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" }}>
            <p style={{ margin: 0, color: "#777" }}>💼 Total Jobs</p>
            <h2 style={{ margin: "10px 0 0", fontSize: "32px" }}>{jobs.length}</h2>
          </div>

          <div style={{ backgroundColor: "#ffffff", padding: "25px", borderRadius: "10px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" }}>
            <h2 style={{ marginTop: 0 }}>💼 Available Jobs</h2>

            <div className="admin-toolbar">
              <input
                type="text"
                className="admin-input"
                placeholder="Search by title, location, or keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search jobs"
              />
              <select
                className="admin-select"
                value={jobTypeFilter}
                onChange={(e) => setJobTypeFilter(e.target.value)}
                aria-label="Filter by job type"
              >
                <option value="">All Job Types</option>
                <option value="Full Time">Full Time</option>
                <option value="Part Time">Part Time</option>
                <option value="Internship">Internship</option>
                <option value="Contract">Contract</option>
              </select>
              {(searchQuery || jobTypeFilter) && (
                <button
                  type="button"
                  className="admin-btn admin-btn-muted"
                  onClick={() => {
                    setSearchQuery("");
                    setJobTypeFilter("");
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
                    <th style={thStyle}>JOB TITLE</th>
                    <th style={thStyle}>CATEGORY</th>
                    <th style={thStyle}>LOCATION</th>
                    <th style={thStyle}>SALARY</th>
                    <th style={thStyle}>JOB TYPE</th>
                    <th style={thStyle}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJobs.length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ padding: "30px", textAlign: "center", color: "#777" }}>
                        No jobs found
                      </td>
                    </tr>
                  ) : (
                    filteredJobs.map((job) => (
                      <tr key={job.jobID}>
                        <td style={tdStyle}>#{job.jobID}</td>
                        <td style={tdStyle}>
                          <strong>{job.title}</strong>
                          <div style={{ color: "#64748b", fontSize: "12px", marginTop: "3px" }}>
                            {job.description ? String(job.description).slice(0, 80) : "No description"}
                          </div>
                        </td>
                        <td style={tdStyle}>{getCategoryName(job.categoryID)}</td>
                        <td style={tdStyle}>📍 {job.location || "Not specified"}</td>
                        <td style={tdStyle}>{job.salary != null ? `₹${job.salary}` : "Not specified"}</td>
                        <td style={tdStyle}>
                          <span style={{ backgroundColor: "#e8f0fe", color: "#3157a4", padding: "6px 12px", borderRadius: "15px", fontSize: "13px", fontWeight: "bold" }}>
                            {job.jobType || "Not Specified"}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>
                          <button
                            type="button"
                            className="admin-btn admin-btn-primary"
                            style={{ marginRight: "6px" }}
                            onClick={() => setEditingJob({ ...job, salary: job.salary != null ? String(job.salary) : "", categoryID: job.categoryID != null ? String(job.categoryID) : "" })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger"
                            onClick={() => handleDeleteJob(job.jobID)}
                          >
                            Delete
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

      {editingJob && (
        <div className="admin-modal-backdrop" onClick={() => setEditingJob(null)}>
          <div className="admin-modal" role="dialog" aria-modal="true" aria-label="Edit Job" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>Edit Job #{editingJob.jobID}</h2>
            <form onSubmit={handleSaveJob}>
              <div className="admin-form-grid">
                <input
                  type="text"
                  className="admin-input admin-form-full"
                  placeholder="Job Title"
                  value={editingJob.title || ""}
                  onChange={(e) => setEditingJob({ ...editingJob, title: e.target.value })}
                  maxLength={150}
                  required
                />
                <textarea
                  className="admin-input admin-form-full"
                  placeholder="Description"
                  style={{ height: "90px", resize: "vertical" }}
                  value={editingJob.description || ""}
                  onChange={(e) => setEditingJob({ ...editingJob, description: e.target.value })}
                />
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Location"
                  value={editingJob.location || ""}
                  onChange={(e) => setEditingJob({ ...editingJob, location: e.target.value })}
                  maxLength={100}
                />
                <input
                  type="number"
                  className="admin-input"
                  placeholder="Salary"
                  min="0"
                  step="any"
                  value={editingJob.salary}
                  onChange={(e) => setEditingJob({ ...editingJob, salary: e.target.value })}
                />
                <select
                  className="admin-select"
                  value={editingJob.categoryID}
                  onChange={(e) => setEditingJob({ ...editingJob, categoryID: e.target.value })}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((cat) => (
                    <option key={cat.categoryID} value={cat.categoryID}>{cat.categoryName}</option>
                  ))}
                </select>
                <select
                  className="admin-select"
                  value={editingJob.jobType || ""}
                  onChange={(e) => setEditingJob({ ...editingJob, jobType: e.target.value })}
                >
                  <option value="">Select Job Type</option>
                  <option value="Full Time">Full Time</option>
                  <option value="Part Time">Part Time</option>
                  <option value="Internship">Internship</option>
                  <option value="Contract">Contract</option>
                </select>
              </div>
              <div style={{ display: "flex", gap: "10px", marginTop: "16px" }}>
                <button type="submit" className="admin-btn admin-btn-primary">Save Changes</button>
                <button type="button" className="admin-btn admin-btn-muted" onClick={() => setEditingJob(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const thStyle = { padding: "14px", textAlign: "left", borderBottom: "1px solid #ddd", fontSize: "13px" };
const tdStyle = { padding: "14px", borderBottom: "1px solid #eee" };

export default Jobs;
