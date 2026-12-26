import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import API_BASE_URL, { openResumePdf } from "./config/api";
import { useAuth } from "./context/AuthContext";
import InlineBanner from "./components/InlineBanner";
import { extractErrorMessage, formatDate, getStatusBadgeStyle } from "./utils/formatters";
import "./EmployerDashboard.css";

const API = API_BASE_URL;

function EmployerDashboard() {
  const navigate = useNavigate();
  const { logout: authLogout } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [jobSeekers, setJobSeekers] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [employerProfile, setEmployerProfile] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingJobId, setEditingJobId] = useState(null);
  const [selectedResume, setSelectedResume] = useState(null);
  const [banner, setBanner] = useState(null);

  // Job form
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [salary, setSalary] = useState("");
  const [jobType, setJobType] = useState("");
  const [categoryID, setCategoryID] = useState("");

  // Filters
  const [jobSearch, setJobSearch] = useState("");
  const [applicantSearch, setApplicantSearch] = useState("");
  const [applicantJobFilter, setApplicantJobFilter] = useState("");
  const [applicantStatusFilter, setApplicantStatusFilter] = useState("");

  // Company / profile form
  const [profileName, setProfileName] = useState("");
  const [profileDesc, setProfileDesc] = useState("");
  const [profileLocation, setProfileLocation] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [companyCategoryID, setCompanyCategoryID] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [
        jobsResponse,
        applicationsResponse,
        meResponse,
        jobSeekersResponse,
        resumesResponse,
        categoriesResponse,
        companiesResponse
      ] = await Promise.all([
        axios.get(`${API}/api/jobs`),
        axios.get(`${API}/api/applications`),
        axios.get(`${API}/api/users/me`),
        axios.get(`${API}/api/jobseekers`),
        axios.get(`${API}/api/resumes`),
        axios.get(`${API}/api/categories`),
        axios.get(`${API}/api/companies`)
      ]);

      const me = meResponse.data || null;
      const allCompanies = companiesResponse.data || [];

      setJobs(jobsResponse.data || []);
      setApplications(applicationsResponse.data || []);
      setJobSeekers(jobSeekersResponse.data || []);
      setResumes(resumesResponse.data || []);
      setCategories(categoriesResponse.data || []);
      setCompanies(allCompanies);

      const matchedUserId = me ? me.id ?? me.userID ?? me.userId : null;

      if (matchedUserId != null) {
        try {
          const employerResponse = await axios.get(
            `${API}/api/employers/user/${matchedUserId}`
          );
          const emp = employerResponse.data || null;
          setEmployerProfile(emp);
          if (emp) {
            setProfileName(emp.companyName || "");
            setProfileDesc(emp.companyDescription || "");
            setProfileLocation(emp.location || "");
            const myComp = allCompanies.find(
              (c) => String(c.employerID) === String(emp.employerID ?? emp.employerId)
            );
            setCompanyWebsite(myComp?.website || "");
            setCompanyCategoryID(myComp?.categoryID != null ? String(myComp.categoryID) : "");
          }
        } catch (employerError) {
          if (employerError.response?.status === 404) {
            setEmployerProfile(null);
          } else {
            console.error("Error loading employer profile:", employerError);
            setEmployerProfile(null);
          }
        }
      } else {
        setEmployerProfile(null);
      }
    } catch (error) {
      console.error("Error loading dashboard:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Unable to load employer dashboard data.")
      });
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getEmployerId = () => {
    if (!employerProfile) return null;
    return employerProfile.employerID ?? employerProfile.employerId ?? null;
  };

  const employerId = getEmployerId();
  const employerCompany =
    employerId != null
      ? companies.find((c) => String(c.employerID) === String(employerId)) || null
      : null;

  const employerJobs =
    employerId != null
      ? jobs.filter((job) => String(job.employerID) === String(employerId))
      : [];

  const employerJobIds = new Set(employerJobs.map((job) => String(job.jobID)));

  const employerApplications = applications.filter((application) =>
    employerJobIds.has(String(application.jobID))
  );

  const getCategoryName = (catId) => {
    const cat = categories.find((c) => String(c.categoryID) === String(catId));
    return cat ? cat.categoryName : "Uncategorized";
  };

  const getJobTitle = (jobID) => {
    const job = jobs.find((item) => String(item.jobID) === String(jobID));
    return job ? job.title : "Unknown Job";
  };

  const getApplicant = (seekerID) =>
    jobSeekers.find((item) => String(item.seekerID) === String(seekerID)) || null;

  const getApplicantName = (seekerID) => {
    const seeker = getApplicant(seekerID);
    if (!seeker) return "Unknown Applicant";
    return seeker.fullName || seeker.email || "Unknown Applicant";
  };

  const getResume = (application) => {
    if (!application) return null;
    if (application.resumeID != null) {
      return resumes.find((r) => String(r.resumeID) === String(application.resumeID)) || null;
    }
    return resumes.find((r) => String(r.seekerID) === String(application.seekerID)) || null;
  };

  const viewResume = (application) => {
    const resume = getResume(application);
    if (resume) {
      setSelectedResume(resume);
    } else {
      setBanner({ type: "warning", text: "Resume not found for this applicant." });
    }
  };

  const getStatusCount = (status) =>
    employerApplications.filter(
      (a) => String(a.status || "").toLowerCase() === status.toLowerCase()
    ).length;

  const resetJobForm = () => {
    setTitle("");
    setDescription("");
    setLocation("");
    setSalary("");
    setJobType("");
    setCategoryID("");
    setEditingJobId(null);
    setShowForm(false);
  };

  const handleEditJob = (job) => {
    setActiveTab("overview");
    setEditingJobId(job.jobID);
    setTitle(job.title || "");
    setDescription(job.description || "");
    setLocation(job.location || "");
    setSalary(job.salary != null ? String(job.salary) : "");
    setJobType(job.jobType || "");
    setCategoryID(job.categoryID != null ? String(job.categoryID) : "");
    setShowForm(true);
    setBanner(null);
  };

  const handleDeleteJob = async (jobID) => {
    if (!window.confirm("Delete this job posting?")) return;
    setBanner(null);
    try {
      await axios.delete(`${API}/api/jobs/${jobID}`);
      setBanner({ type: "success", text: "Job deleted successfully." });
      await loadData();
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not delete the job. Please try again.")
      });
    }
  };

  const handlePostJob = async (e) => {
    e.preventDefault();
    setBanner(null);

    if (employerId == null) {
      setBanner({
        type: "warning",
        text: "Employer profile not found. Please log out and log in again."
      });
      return;
    }

    const numericSalary = salary !== "" ? Number(salary) : null;
    if (numericSalary != null && (!Number.isFinite(numericSalary) || numericSalary < 0)) {
      setBanner({ type: "warning", text: "Please enter a valid non-negative salary." });
      return;
    }

    try {
      const payload = {
        employerID: employerId,
        categoryID: categoryID ? Number(categoryID) : null,
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        salary: numericSalary,
        jobType: jobType
      };

      if (editingJobId != null) {
        await axios.put(`${API}/api/jobs/${editingJobId}`, payload, {
          headers: { "Content-Type": "application/json" }
        });
        setBanner({ type: "success", text: "Job updated successfully!" });
      } else {
        await axios.post(`${API}/api/jobs/add`, payload, {
          headers: { "Content-Type": "application/json" }
        });
        setBanner({ type: "success", text: "Job posted successfully!" });
      }

      resetJobForm();
      await loadData();
    } catch (error) {
      console.error("Error saving job:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not save the job right now. Please check your details and try again.")
      });
    }
  };

  const handleStatusChange = async (applicationID, status) => {
    setBanner(null);
    try {
      await axios.patch(
        `${API}/api/applications/${applicationID}/status`,
        status,
        { headers: { "Content-Type": "text/plain" } }
      );
      setBanner({ type: "success", text: "Applicant status updated successfully!" });
      await loadData();
    } catch (error) {
      console.error("Status update error:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Status update failed. Please try again.")
      });
    }
  };

  const handleSaveCompanyProfile = async (e) => {
    e.preventDefault();
    setBanner(null);

    if (employerId == null) {
      setBanner({ type: "warning", text: "Employer profile not initialized. Please log in again." });
      return;
    }
    if (!profileName.trim() || !profileLocation.trim()) {
      setBanner({ type: "warning", text: "Company name and location are required." });
      return;
    }

    setSavingProfile(true);
    try {
      await axios.put(`${API}/api/employers/${employerId}`, {
        companyName: profileName.trim(),
        companyDescription: profileDesc.trim(),
        location: profileLocation.trim()
      });

      const companyPayload = {
        employerID: Number(employerId),
        categoryID: companyCategoryID ? Number(companyCategoryID) : null,
        companyName: profileName.trim(),
        description: profileDesc.trim(),
        location: profileLocation.trim(),
        website: companyWebsite.trim()
      };

      if (employerCompany) {
        await axios.put(`${API}/api/companies/${employerCompany.companyID}`, companyPayload);
      } else {
        await axios.post(`${API}/api/companies/add`, companyPayload);
      }

      setBanner({ type: "success", text: "Company profile saved successfully!" });
      await loadData();
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not save company profile. Please try again.")
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    authLogout();
    navigate("/login");
  };

  const filteredEmployerJobs = employerJobs.filter((job) => {
    const q = jobSearch.trim().toLowerCase();
    return (
      !q ||
      String(job.title || "").toLowerCase().includes(q) ||
      String(job.location || "").toLowerCase().includes(q)
    );
  });

  const filteredApplications = employerApplications.filter((app) => {
    const q = applicantSearch.trim().toLowerCase();
    const seeker = getApplicant(app.seekerID);
    const matchesQuery =
      !q ||
      getJobTitle(app.jobID).toLowerCase().includes(q) ||
      getApplicantName(app.seekerID).toLowerCase().includes(q) ||
      String(seeker?.email || "").toLowerCase().includes(q);
    const matchesJob =
      !applicantJobFilter || String(app.jobID) === String(applicantJobFilter);
    const matchesStatus =
      !applicantStatusFilter ||
      String(app.status || "Applied").toLowerCase() === applicantStatusFilter.toLowerCase();
    return matchesQuery && matchesJob && matchesStatus;
  });

  return (
    <div className="emp-page">
      <header className="emp-header">
        <div>
          <h1>💼 JobPortal</h1>
          <p>Employer Dashboard {employerProfile?.companyName ? `— ${employerProfile.companyName}` : ""}</p>
        </div>

        <button type="button" className="emp-logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </header>

      <main className="emp-container">
        <InlineBanner banner={banner} onDismiss={() => setBanner(null)} />

        {employerId == null && (
          <div
            role="status"
            style={{
              backgroundColor: "#fff3cd",
              color: "#856404",
              border: "1px solid #ffe69c",
              padding: "12px 16px",
              borderRadius: "8px",
              marginBottom: "20px"
            }}
          >
            Employer profile not found. Please log out and log in again to initialize your profile.
          </div>
        )}

        <nav className="emp-tabs" aria-label="Employer dashboard tabs">
          <button
            type="button"
            className={`emp-tab-btn ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            Overview &amp; Jobs
          </button>
          <button
            type="button"
            className={`emp-tab-btn ${activeTab === "applicants" ? "active" : ""}`}
            onClick={() => setActiveTab("applicants")}
          >
            Applicants ({employerApplications.length})
          </button>
          <button
            type="button"
            className={`emp-tab-btn ${activeTab === "company" ? "active" : ""}`}
            onClick={() => setActiveTab("company")}
          >
            Company Profile
          </button>
        </nav>

        {activeTab === "overview" && (
          <>
            <div className="emp-toolbar">
              <h2>Welcome Employer 👋</h2>

              <button
                type="button"
                className="emp-primary-btn"
                onClick={() => {
                  if (showForm && editingJobId == null) {
                    resetJobForm();
                  } else {
                    resetJobForm();
                    setShowForm(true);
                  }
                }}
              >
                + Post New Job
              </button>
            </div>

            {showForm && (
              <div className="emp-section">
                <h2 style={{ marginTop: 0 }}>
                  {editingJobId != null ? "✏️ Edit Job" : "📝 Post New Job"}
                </h2>

                <form onSubmit={handlePostJob}>
                  <div className="emp-form-grid">
                    <input
                      type="text"
                      placeholder="Job Title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={150}
                      required
                      className="emp-input emp-form-full"
                    />

                    <textarea
                      placeholder="Job Description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      required
                      className="emp-input emp-form-full"
                      style={{ height: "100px", resize: "vertical" }}
                    />

                    <input
                      type="text"
                      placeholder="Location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      maxLength={100}
                      required
                      className="emp-input"
                    />

                    <input
                      type="number"
                      placeholder="Salary"
                      min="0"
                      step="any"
                      value={salary}
                      onChange={(e) => setSalary(e.target.value)}
                      required
                      className="emp-input"
                    />

                    {categories.length > 0 && (
                      <select
                        value={categoryID}
                        onChange={(e) => setCategoryID(e.target.value)}
                        className="emp-input"
                        aria-label="Job category"
                      >
                        <option value="">Select Category</option>
                        {categories.map((cat) => (
                          <option key={cat.categoryID} value={cat.categoryID}>
                            {cat.categoryName}
                          </option>
                        ))}
                      </select>
                    )}

                    <select
                      value={jobType}
                      onChange={(e) => setJobType(e.target.value)}
                      required
                      className="emp-input"
                      aria-label="Job type"
                    >
                      <option value="">Select Job Type</option>
                      <option value="Full Time">Full Time</option>
                      <option value="Part Time">Part Time</option>
                      <option value="Internship">Internship</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>

                  <div className="emp-form-actions">
                    <button
                      type="submit"
                      style={{
                        backgroundColor: "#0d6efd",
                        color: "white",
                        border: "none",
                        padding: "12px 25px",
                        borderRadius: "6px",
                        cursor: "pointer",
                        fontWeight: "bold"
                      }}
                    >
                      {editingJobId != null ? "Update Job" : "Post Job"}
                    </button>

                    <button
                      type="button"
                      onClick={resetJobForm}
                      style={{
                        backgroundColor: "#6c757d",
                        color: "white",
                        border: "none",
                        padding: "12px 25px",
                        borderRadius: "6px",
                        cursor: "pointer"
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="emp-stats-grid">
              <div className="emp-card">
                <h3>Total Jobs</h3>
                <h1>{employerJobs.length}</h1>
              </div>
              <div className="emp-card">
                <h3>Total Applications</h3>
                <h1>{employerApplications.length}</h1>
              </div>
              <div className="emp-card">
                <h3>Applied</h3>
                <h1>{getStatusCount("Applied")}</h1>
              </div>
              <div className="emp-card">
                <h3>Under Review</h3>
                <h1>{getStatusCount("Under Review")}</h1>
              </div>
              <div className="emp-card">
                <h3>Shortlisted</h3>
                <h1>{getStatusCount("Shortlisted")}</h1>
              </div>
              <div className="emp-card">
                <h3>Selected</h3>
                <h1>{getStatusCount("Selected")}</h1>
              </div>
              <div className="emp-card">
                <h3>Rejected</h3>
                <h1>{getStatusCount("Rejected")}</h1>
              </div>
            </div>

            <section className="emp-section">
              <h2 style={{ marginTop: 0 }}>📋 Posted Jobs</h2>

              <div className="emp-filter-bar">
                <input
                  type="text"
                  className="emp-input"
                  placeholder="Search posted jobs by title or location..."
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  aria-label="Search posted jobs"
                />
              </div>

              <div className="emp-table-wrap">
                <table className="emp-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Job Title</th>
                      <th>Category</th>
                      <th>Location</th>
                      <th>Salary</th>
                      <th>Job Type</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredEmployerJobs.length === 0 ? (
                      <tr>
                        <td colSpan="7" style={{ textAlign: "center", color: "#64748b" }}>
                          {employerJobs.length === 0
                            ? "No jobs posted yet. Click “+ Post New Job” to create your first listing."
                            : "No matching job postings found."}
                        </td>
                      </tr>
                    ) : (
                      filteredEmployerJobs.map((job) => (
                        <tr key={job.jobID}>
                          <td>{job.jobID}</td>
                          <td>{job.title}</td>
                          <td>{getCategoryName(job.categoryID)}</td>
                          <td>{job.location || "Not specified"}</td>
                          <td>{job.salary != null ? `₹${job.salary}` : "Not specified"}</td>
                          <td>{job.jobType || "Not Specified"}</td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <button
                              type="button"
                              onClick={() => handleEditJob(job)}
                              style={{
                                backgroundColor: "#0d6efd",
                                color: "white",
                                border: "none",
                                padding: "6px 12px",
                                borderRadius: "5px",
                                cursor: "pointer",
                                marginRight: "6px",
                                fontSize: "12px"
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteJob(job.jobID)}
                              style={{
                                backgroundColor: "#dc3545",
                                color: "white",
                                border: "none",
                                padding: "6px 12px",
                                borderRadius: "5px",
                                cursor: "pointer",
                                fontSize: "12px"
                              }}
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
            </section>
          </>
        )}

        {activeTab === "applicants" && (
          <section className="emp-section" style={{ marginTop: 0 }}>
            <h2 style={{ marginTop: 0 }}>📄 Applicants for Your Jobs</h2>

            <div className="emp-filter-bar">
              <input
                type="text"
                className="emp-input"
                placeholder="Search by applicant name, email, or job..."
                value={applicantSearch}
                onChange={(e) => setApplicantSearch(e.target.value)}
                aria-label="Search applicants"
              />
              <select
                className="emp-input"
                value={applicantJobFilter}
                onChange={(e) => setApplicantJobFilter(e.target.value)}
                aria-label="Filter applicants by job"
              >
                <option value="">All Jobs</option>
                {employerJobs.map((job) => (
                  <option key={job.jobID} value={job.jobID}>
                    {job.title}
                  </option>
                ))}
              </select>
              <select
                className="emp-input"
                value={applicantStatusFilter}
                onChange={(e) => setApplicantStatusFilter(e.target.value)}
                aria-label="Filter applicants by status"
              >
                <option value="">All Statuses</option>
                <option value="Applied">Applied</option>
                <option value="Under Review">Under Review</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div className="emp-table-wrap">
              <table className="emp-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Job</th>
                    <th>Applicant</th>
                    <th>Applied Date</th>
                    <th>Status</th>
                    <th>Resume</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApplications.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: "center", color: "#64748b" }}>
                        No matching applications found.
                      </td>
                    </tr>
                  ) : (
                    filteredApplications.map((application) => {
                      const seeker = getApplicant(application.seekerID);
                      return (
                        <tr key={application.applicationID}>
                          <td>{application.applicationID}</td>
                          <td>{getJobTitle(application.jobID)}</td>
                          <td>
                            <strong>{getApplicantName(application.seekerID)}</strong>
                            {seeker?.email && (
                              <div style={{ fontSize: "12px", color: "#64748b" }}>{seeker.email}</div>
                            )}
                          </td>
                          <td>{formatDate(application.appliedDate)}</td>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <span
                                className="emp-status-pill"
                                style={getStatusBadgeStyle(application.status)}
                              >
                                {application.status || "Applied"}
                              </span>
                              <select
                                aria-label={`Update status for application ${application.applicationID}`}
                                value={application.status || "Applied"}
                                onChange={(e) =>
                                  handleStatusChange(application.applicationID, e.target.value)
                                }
                                style={{
                                  padding: "6px 8px",
                                  borderRadius: "5px",
                                  border: "1px solid #cbd5e1",
                                  cursor: "pointer"
                                }}
                              >
                                <option value="Applied">Applied</option>
                                <option value="Under Review">Under Review</option>
                                <option value="Shortlisted">Shortlisted</option>
                                <option value="Selected">Selected</option>
                                <option value="Rejected">Rejected</option>
                              </select>
                            </div>
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => viewResume(application)}
                              style={{
                                backgroundColor: "#0d6efd",
                                color: "white",
                                border: "none",
                                padding: "8px 14px",
                                borderRadius: "5px",
                                cursor: "pointer",
                                fontWeight: "bold",
                                whiteSpace: "nowrap"
                              }}
                            >
                              View Resume
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === "company" && (
          <section className="emp-section" style={{ marginTop: 0, maxWidth: "760px" }}>
            <h2 style={{ marginTop: 0 }}>🏢 Company &amp; Employer Profile</h2>
            <p style={{ color: "#64748b", marginTop: 0 }}>
              Update your employer profile and company directory listing.
            </p>

            <form onSubmit={handleSaveCompanyProfile}>
              <div className="emp-form-grid">
                <div className="emp-form-full">
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>Company Name</label>
                  <input
                    type="text"
                    className="emp-input"
                    value={profileName}
                    maxLength={150}
                    onChange={(e) => setProfileName(e.target.value)}
                    required
                  />
                </div>

                <div className="emp-form-full">
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>Company Description (max 255 characters)</label>
                  <textarea
                    className="emp-input"
                    style={{ height: "100px", resize: "vertical" }}
                    maxLength={255}
                    value={profileDesc}
                    onChange={(e) => setProfileDesc(e.target.value)}
                    placeholder="Briefly describe your company..."
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>Location</label>
                  <input
                    type="text"
                    className="emp-input"
                    maxLength={100}
                    value={profileLocation}
                    onChange={(e) => setProfileLocation(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>Category</label>
                  <select
                    className="emp-input"
                    value={companyCategoryID}
                    onChange={(e) => setCompanyCategoryID(e.target.value)}
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((cat) => (
                      <option key={cat.categoryID} value={cat.categoryID}>
                        {cat.categoryName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="emp-form-full">
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>Website (optional)</label>
                  <input
                    type="text"
                    className="emp-input"
                    maxLength={200}
                    placeholder="https://example.com"
                    value={companyWebsite}
                    onChange={(e) => setCompanyWebsite(e.target.value)}
                  />
                </div>
              </div>

              <div className="emp-form-actions">
                <button
                  type="submit"
                  className="emp-primary-btn"
                  disabled={savingProfile || employerId == null}
                >
                  {savingProfile ? "Saving..." : "Save Company Profile"}
                </button>
              </div>
            </form>
          </section>
        )}

        {selectedResume && (
          <div className="emp-modal-backdrop" onClick={() => setSelectedResume(null)}>
            <div
              className="emp-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Applicant Resume"
              onClick={(e) => e.stopPropagation()}
            >
              <h2>📄 Applicant Resume</h2>

              <p>
                <strong>Applicant:</strong> {getApplicantName(selectedResume.seekerID)}
              </p>
              <p>
                <strong>Education:</strong> {selectedResume.education || "Not provided"}
              </p>
              <p>
                <strong>Skills:</strong> {selectedResume.skills || "Not provided"}
              </p>
              <p>
                <strong>Experience:</strong> {selectedResume.experience || "Not provided"}
              </p>
              <p>
                <strong>Resume File:</strong>{" "}
                {selectedResume.filePath ? (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await openResumePdf(selectedResume.resumeID);
                      } catch (err) {
                        setBanner({
                          type: "error",
                          text: extractErrorMessage(err, "Could not open the candidate's resume PDF right now.")
                        });
                      }
                    }}
                    style={{
                      backgroundColor: "#0d6efd",
                      color: "white",
                      border: "none",
                      padding: "6px 12px",
                      borderRadius: "5px",
                      cursor: "pointer",
                      fontSize: "13px"
                    }}
                  >
                    View Resume PDF
                  </button>
                ) : (
                  "No file uploaded"
                )}
              </p>

              <button
                type="button"
                onClick={() => setSelectedResume(null)}
                style={{
                  backgroundColor: "#dc3545",
                  color: "white",
                  border: "none",
                  padding: "10px 20px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: "bold",
                  marginTop: "8px"
                }}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default EmployerDashboard;
