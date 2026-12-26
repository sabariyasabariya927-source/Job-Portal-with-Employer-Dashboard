
import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import API_BASE_URL, { openResumePdf } from "./config/api";
import { useAuth } from "./context/AuthContext";
import InlineBanner from "./components/InlineBanner";
import { extractErrorMessage, formatDate } from "./utils/formatters";
import "./SeekerDashboard.css";

const MAX_PDF_BYTES = 5 * 1024 * 1024;

function SeekerDashboard() {
  const navigate = useNavigate();
  const { email, logout: authLogout } = useAuth();

  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [seekerProfile, setSeekerProfile] = useState(null);
  const [page, setPage] = useState("home");

  const [editMode, setEditMode] = useState(false);
  const [createMode, setCreateMode] = useState(false);

  const [skills, setSkills] = useState("");
  const [education, setEducation] = useState("");
  const [experience, setExperience] = useState("");

  const [profileFullName, setProfileFullName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterJobType, setFilterJobType] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [banner, setBanner] = useState(null);

  const API = API_BASE_URL;

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      const [jobsResponse, categoriesResponse, meResponse, resumesResponse, applicationsResponse] =
        await Promise.all([
          axios.get(`${API}/api/jobs`),
          axios.get(`${API}/api/categories`),
          axios.get(`${API}/api/users/me`),
          axios.get(`${API}/api/resumes`),
          axios.get(`${API}/api/applications`)
        ]);

      const me = meResponse.data || null;

      setJobs(jobsResponse.data || []);
      setCategories(categoriesResponse.data || []);
      setCurrentUser(me);
      setResumes(resumesResponse.data || []);
      setApplications(applicationsResponse.data || []);

      const matchedUserId = me ? me.id ?? me.userID ?? me.userId : null;

      if (matchedUserId != null) {
        try {
          const profileResponse = await axios.get(
            `${API}/api/jobseekers/user/${matchedUserId}`
          );
          const profile = profileResponse.data || null;
          setSeekerProfile(profile);
          if (profile) {
            setProfileFullName(profile.fullName || "");
            setProfileEmail(profile.email || "");
          }
        } catch (profileError) {
          if (profileError.response?.status === 404) {
            setSeekerProfile(null);
          } else {
            console.error("Error fetching job seeker profile:", profileError);
            setSeekerProfile(null);
          }
        }
      } else {
        setSeekerProfile(null);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Unable to load data. Please check the backend connection.")
      });
    } finally {
      setLoading(false);
    }
  }, [API]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getResumeId = (resume) => {
    if (!resume) return null;
    return resume.resumeID ?? resume.resumeId ?? resume.id;
  };

  const getSeekerId = () => {
    if (!seekerProfile) return null;
    return seekerProfile.seekerID ?? seekerProfile.seekerId ?? null;
  };

  const getCurrentUser = () => currentUser;

  const getCurrentResume = () => {
    const seekerId = getSeekerId();
    if (seekerId == null) return null;

    return (
      resumes.find(
        (resume) =>
          String(resume.seekerID ?? resume.seekerId) ===
          String(seekerId)
      ) || null
    );
  };

  const getMyApplications = () => {
    const seekerId = getSeekerId();
    if (seekerId == null) return [];

    return applications.filter(
      (application) =>
        String(application.seekerID ?? application.seekerId) ===
        String(seekerId)
    );
  };

  const getJob = (jobID) =>
    jobs.find(
      (job) => String(job.jobID ?? job.jobId) === String(jobID)
    );

  const applyJob = async (jobID) => {
    setBanner(null);
    try {
      const user = getCurrentUser();

      if (!user) {
        setBanner({ type: "error", text: "User session not found. Please log in again." });
        return;
      }

      const seekerId = getSeekerId();
      if (seekerId == null) {
        setBanner({
          type: "warning",
          text: "Job seeker profile not found. Please log out and log in again."
        });
        return;
      }

      const resume = getCurrentResume();

      if (!resume) {
        setBanner({
          type: "warning",
          text: "Please create your resume in the My Resume tab before applying."
        });
        return;
      }

      const alreadyApplied = applications.some(
        (application) =>
          String(application.jobID ?? application.jobId) ===
            String(jobID) &&
          String(application.seekerID ?? application.seekerId) ===
            String(seekerId)
      );

      if (alreadyApplied) {
        setBanner({ type: "warning", text: "You have already applied for this job." });
        return;
      }

      const application = {
        jobID,
        seekerID: seekerId,
        resumeID: getResumeId(resume),
        status: "Applied"
      };

      await axios.post(`${API}/api/applications/add`, application);

      setBanner({ type: "success", text: "Job applied successfully!" });
      await fetchData();
    } catch (error) {
      console.error("Apply Job error:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Job application failed. Please try again.")
      });
    }
  };

  const createResume = async () => {
    setBanner(null);
    try {
      const user = getCurrentUser();

      if (!user) {
        setBanner({ type: "error", text: "User session not found. Please log in again." });
        return;
      }

      const seekerId = getSeekerId();
      if (seekerId == null) {
        setBanner({
          type: "warning",
          text: "Job seeker profile not found. Please log out and log in again."
        });
        return;
      }

      if (!education.trim() || !skills.trim() || !experience.trim()) {
        setBanner({ type: "warning", text: "Please fill in education, skills, and experience." });
        return;
      }

      const newResume = {
        seekerID: seekerId,
        filePath: null,
        skills: skills.trim(),
        education: education.trim(),
        experience: experience.trim()
      };

      await axios.post(`${API}/api/resumes/add`, newResume);

      setBanner({ type: "success", text: "Resume created successfully!" });

      setCreateMode(false);
      setSkills("");
      setEducation("");
      setExperience("");

      await fetchData();
    } catch (error) {
      console.error("Create Resume error:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Resume creation failed. Please try again.")
      });
    }
  };

  const startEditResume = () => {
    const resume = getCurrentResume();

    if (!resume) {
      setBanner({ type: "warning", text: "Resume not found." });
      return;
    }

    setSkills(resume.skills || "");
    setEducation(resume.education || "");
    setExperience(resume.experience || "");
    setEditMode(true);
  };

  const updateResume = async () => {
    setBanner(null);
    try {
      const resume = getCurrentResume();

      if (!resume) {
        setBanner({ type: "warning", text: "Resume not found." });
        return;
      }

      if (!education.trim() || !skills.trim() || !experience.trim()) {
        setBanner({ type: "warning", text: "Please fill in education, skills, and experience." });
        return;
      }

      const updatedResume = {
        seekerID: resume.seekerID ?? resume.seekerId,
        filePath: resume.filePath,
        skills: skills.trim(),
        education: education.trim(),
        experience: experience.trim()
      };

      await axios.patch(
        `${API}/api/resumes/${getResumeId(resume)}`,
        updatedResume
      );

      setBanner({ type: "success", text: "Resume updated successfully!" });

      setEditMode(false);
      await fetchData();
    } catch (error) {
      console.error("Update Resume error:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Resume update failed. Please try again.")
      });
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files[0];

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const isPdfExt = file.name && file.name.toLowerCase().endsWith(".pdf");
    const isPdfMime = !file.type || file.type === "application/pdf";
    if (!isPdfExt || !isPdfMime) {
      setBanner({ type: "warning", text: "Only PDF files are allowed." });
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setBanner({ type: "warning", text: "Resume PDF must be 5 MB or smaller." });
      event.target.value = "";
      setSelectedFile(null);
      return;
    }

    setBanner(null);
    setSelectedFile(file);
  };

  const uploadResume = async () => {
    setBanner(null);
    try {
      const resume = getCurrentResume();

      if (!resume) {
        setBanner({ type: "warning", text: "Please create your resume before uploading a PDF." });
        return;
      }

      if (!selectedFile) {
        setBanner({ type: "warning", text: "Please select a PDF file first." });
        return;
      }

      const formData = new FormData();
      formData.append("file", selectedFile);

      setUploading(true);

      await axios.post(
        `${API}/api/resumes/${getResumeId(resume)}/upload`,
        formData
      );

      setBanner({ type: "success", text: "Resume PDF uploaded successfully!" });

      setSelectedFile(null);
      await fetchData();
    } catch (error) {
      console.error("Upload Resume error:", error);
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Resume PDF upload failed. Please try again.")
      });
    } finally {
      setUploading(false);
    }
  };

  const withdrawApplication = async (applicationID) => {
    if (!window.confirm("Withdraw this job application?")) return;
    setBanner(null);
    try {
      await axios.delete(`${API}/api/applications/${applicationID}`);
      setBanner({ type: "success", text: "Application withdrawn successfully." });
      await fetchData();
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not withdraw application right now.")
      });
    }
  };

  const deleteResume = async (resume) => {
    const resumeId = getResumeId(resume);
    if (!resumeId || !window.confirm("Delete this resume? This will also remove any uploaded PDF.")) return;
    setBanner(null);
    try {
      await axios.delete(`${API}/api/resumes/${resumeId}`);
      setBanner({ type: "success", text: "Resume deleted successfully." });
      await fetchData();
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not delete resume. It may be linked to an existing application.")
      });
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setBanner(null);
    const seekerId = getSeekerId();
    if (seekerId == null) {
      setBanner({ type: "warning", text: "Job seeker profile not found. Please log in again." });
      return;
    }
    if (!profileFullName.trim() || !profileEmail.trim()) {
      setBanner({ type: "warning", text: "Full name and email are required." });
      return;
    }
    setSavingProfile(true);
    try {
      await axios.put(`${API}/api/jobseekers/${seekerId}`, {
        fullName: profileFullName.trim(),
        email: profileEmail.trim()
      });
      setBanner({ type: "success", text: "Profile updated successfully!" });
      await fetchData();
    } catch (error) {
      setBanner({
        type: "error",
        text: extractErrorMessage(error, "Could not update profile right now.")
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const logout = () => {
    authLogout();
    navigate("/");
  };

  const changePage = (nextPage) => {
    setPage(nextPage);
    setEditMode(false);
    setCreateMode(false);
  };

  const buttonStyle = {
    border: "none",
    padding: "11px 18px",
    borderRadius: "7px",
    cursor: "pointer",
    fontWeight: "600"
  };

  const greenButton = {
    ...buttonStyle,
    backgroundColor: "#198754",
    color: "white"
  };

  const blueButton = {
    ...buttonStyle,
    backgroundColor: "#0d6efd",
    color: "white"
  };

  const cardStyle = {
    border: "1px solid #e2e8f0",
    padding: "22px",
    marginBottom: "18px",
    borderRadius: "10px",
    backgroundColor: "#ffffff"
  };

  const inputStyle = {
    width: "100%",
    padding: "12px",
    marginTop: "7px",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    borderRadius: "7px",
    fontSize: "15px"
  };

  const resumeForm = (title, onSave, saveLabel) => (
    <div style={{ ...cardStyle, maxWidth: "650px" }}>
      <h3>{title}</h3>

      <div style={{ marginBottom: "18px" }}>
        <label><b>Education</b></label>
        <input
          style={inputStyle}
          value={education}
          onChange={(e) => setEducation(e.target.value)}
          placeholder="Enter your education"
        />
      </div>

      <div style={{ marginBottom: "18px" }}>
        <label><b>Skills</b></label>
        <input
          style={inputStyle}
          value={skills}
          onChange={(e) => setSkills(e.target.value)}
          placeholder="Enter your skills"
        />
      </div>

      <div style={{ marginBottom: "20px" }}>
        <label><b>Experience</b></label>
        <input
          style={inputStyle}
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
          placeholder="Enter your experience"
        />
      </div>

      <button style={greenButton} onClick={onSave}>
        {saveLabel}
      </button>

      <button
        style={{ ...buttonStyle, marginLeft: "10px", background: "#e2e8f0" }}
        onClick={() => {
          setCreateMode(false);
          setEditMode(false);
        }}
      >
        Cancel
      </button>
    </div>
  );

  const filteredJobs = jobs.filter((job) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      String(job.title || "").toLowerCase().includes(q) ||
      String(job.location || "").toLowerCase().includes(q) ||
      String(job.description || "").toLowerCase().includes(q);
    const matchesType =
      !filterJobType ||
      String(job.jobType || "").toLowerCase() === filterJobType.toLowerCase();
    const matchesCategory =
      !filterCategory ||
      String(job.categoryID) === String(filterCategory);
    return matchesQuery && matchesType && matchesCategory;
  });

  const getCategoryName = (catId) => {
    const cat = categories.find((c) => String(c.categoryID) === String(catId));
    return cat ? cat.categoryName : "Uncategorized";
  };

  return (
    <div className="seeker-dashboard">
      <header className="seeker-header">
        <div>
          <h1>Job Seeker Dashboard</h1>
          <p>Welcome, {email}</p>
        </div>

        <button
          className="seeker-logout"
          onClick={logout}
        >
          Logout
        </button>
      </header>

      <nav className="seeker-navigation">
        <button
          className={page === "home" ? "active" : ""}
          onClick={() => changePage("home")}
        >
          Home
        </button>

        <button
          className={page === "applications" ? "active" : ""}
          onClick={() => changePage("applications")}
        >
          My Applications
        </button>

        <button
          className={page === "resume" ? "active" : ""}
          onClick={() => changePage("resume")}
        >
          My Resume
        </button>

        <button
          className={page === "profile" ? "active" : ""}
          onClick={() => changePage("profile")}
        >
          My Profile
        </button>
      </nav>

      <main className="seeker-content">
        <InlineBanner banner={banner} onDismiss={() => setBanner(null)} />
        {page === "home" && (
          <section>
            <h2>Available Jobs</h2>
            <p className="seeker-subtitle">
              Explore opportunities and apply for jobs that match your skills.
            </p>

            <div className="seeker-search-bar">
              <input
                type="text"
                placeholder="Search by job title, location, or keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search jobs"
              />
              <select
                value={filterJobType}
                onChange={(e) => setFilterJobType(e.target.value)}
                aria-label="Filter by job type"
              >
                <option value="">All Job Types</option>
                <option value="Full Time">Full Time</option>
                <option value="Part Time">Part Time</option>
                <option value="Internship">Internship</option>
                <option value="Contract">Contract</option>
              </select>
              {categories.length > 0 && (
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  aria-label="Filter by category"
                >
                  <option value="">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.categoryID} value={cat.categoryID}>
                      {cat.categoryName}
                    </option>
                  ))}
                </select>
              )}
              {(searchQuery || filterJobType || filterCategory) && (
                <button
                  type="button"
                  style={{ ...buttonStyle, background: "#e2e8f0", color: "#334155" }}
                  onClick={() => {
                    setSearchQuery("");
                    setFilterJobType("");
                    setFilterCategory("");
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            {loading ? (
              <p>Loading jobs...</p>
            ) : filteredJobs.length === 0 ? (
              <div className="seeker-empty">
                <h3>No matching jobs</h3>
                <p>Try clearing your search filters or check back soon for new openings.</p>
              </div>
            ) : (
              <div className="seeker-job-list">
                {filteredJobs.map((job) => {
                  const seekerId = getSeekerId();

                  const alreadyApplied = seekerId != null
                    ? applications.some(
                        (application) =>
                          String(application.jobID ?? application.jobId) ===
                            String(job.jobID ?? job.jobId) &&
                          String(application.seekerID ?? application.seekerId) ===
                            String(seekerId)
                      )
                    : false;

                  return (
                    <article
                      className="seeker-job-card"
                      key={job.jobID ?? job.jobId}
                    >
                      <div className="seeker-job-top">
                        <div>
                          <h3>{job.title}</h3>
                          <p className="seeker-job-location">
                            {job.location || "Location not specified"}
                          </p>
                        </div>

                        <span className="seeker-job-type">
                          {job.jobType || "Full-time"}
                        </span>
                      </div>

                      <p>
                        <b>Description:</b>{" "}
                        {job.description || "No description provided"}
                      </p>

                      <p>
                        <b>Category:</b> {getCategoryName(job.categoryID)}
                      </p>

                      <p>
                        <b>Salary:</b>{" "}
                        {job.salary != null ? `₹${job.salary}` : "Not specified"}
                      </p>

                      <button
                        style={alreadyApplied
                          ? { ...buttonStyle, background: "#64748b", color: "white" }
                          : greenButton}
                        disabled={alreadyApplied}
                        onClick={() => applyJob(job.jobID ?? job.jobId)}
                      >
                        {alreadyApplied ? "Already Applied" : "Apply Job"}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {page === "applications" && (
          <section>
            <h2>My Applications</h2>
            <p className="seeker-subtitle">
              Track the status of the jobs you have applied for.
            </p>

            {loading ? (
              <p>Loading applications...</p>
            ) : getMyApplications().length === 0 ? (
              <div className="seeker-empty">
                <h3>No applications yet</h3>
                <p>You have not applied for any jobs yet.</p>
                <button
                  style={blueButton}
                  onClick={() => changePage("home")}
                >
                  Browse Available Jobs
                </button>
              </div>
            ) : (
              <div className="seeker-job-list">
                {getMyApplications().map((application, index) => {
                  const job = getJob(
                    application.jobID ?? application.jobId
                  );

                  const status = application.status || "Applied";

                  return (
                    <article
                      className="seeker-job-card"
                      key={application.applicationID ?? application.applicationId ?? index}
                    >
                      <h3>{job ? job.title : "Job Not Found"}</h3>

                      <p>
                        <b>Application ID:</b>{" "}
                        {application.applicationID ?? application.applicationId ?? "N/A"}
                      </p>

                      {job && (
                        <>
                          <p><b>Location:</b> {job.location || "Not specified"}</p>
                          <p><b>Salary:</b> {job.salary != null ? `₹${job.salary}` : "Not specified"}</p>
                          <p><b>Job Type:</b> {job.jobType || "Not specified"}</p>
                        </>
                      )}

                      <p>
                        <b>Status:</b>{" "}
                        <span className={`seeker-status seeker-status-${String(status).toLowerCase().replace(/\s+/g, "-")}`}>
                          {status}
                        </span>
                      </p>

                      <p>
                        <b>Applied Date:</b> {formatDate(application.appliedDate)}
                      </p>

                      <p>
                        <b>Resume ID:</b>{" "}
                        {application.resumeID ?? application.resumeId ?? "N/A"}
                      </p>

                      <div style={{ marginTop: "8px" }}>
                        <button
                          type="button"
                          style={{ ...buttonStyle, backgroundColor: "#dc3545", color: "white", padding: "8px 14px", fontSize: "13px" }}
                          onClick={() => withdrawApplication(application.applicationID ?? application.applicationId)}
                        >
                          Withdraw Application
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {page === "resume" && (
          <section>
            <h2>My Resume</h2>
            <p className="seeker-subtitle">
              Keep your profile updated to help employers review your application.
            </p>

            {loading ? (
              <p>Loading resume...</p>
            ) : (() => {
              const user = getCurrentUser();
              const resume = getCurrentResume();

              if (!user) {
                return (
                  <div className="seeker-empty">
                    <h3>User not found</h3>
                    <p>Logged in email: {email}</p>
                  </div>
                );
              }

              if (getSeekerId() == null) {
                return (
                  <div className="seeker-empty">
                    <h3>Job seeker profile not found</h3>
                    <p>Please log out and log in again to initialize your profile.</p>
                  </div>
                );
              }

              if (!resume) {
                return createMode
                  ? resumeForm("Create Resume", createResume, "Save Resume")
                  : (
                    <div className="seeker-empty">
                      <h3>Resume not found</h3>
                      <p>Create your resume before applying for jobs.</p>
                      <button
                        style={greenButton}
                        onClick={() => setCreateMode(true)}
                      >
                        Create Resume
                      </button>
                    </div>
                  );
              }

              if (editMode) {
                return resumeForm("Edit Resume", updateResume, "Update Resume");
              }

              return (
                <div style={cardStyle}>
                  <div className="seeker-resume-heading">
                    <div className="seeker-avatar">
                      {(user.name || user.email || "U").charAt(0).toUpperCase()}
                    </div>

                    <div>
                      <h3>{user.name || "Job Seeker"}</h3>
                      <p>{user.email}</p>
                    </div>
                  </div>

                  <hr />

                  <p><b>Resume ID:</b> {getResumeId(resume)}</p>
                  <p><b>Education:</b> {resume.education || "Not provided"}</p>
                  <p><b>Skills:</b> {resume.skills || "Not provided"}</p>
                  <p><b>Experience:</b> {resume.experience || "Not provided"}</p>

                  <p>
                    <b>Resume File:</b>{" "}
                    {resume.filePath ? (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await openResumePdf(getResumeId(resume));
                          } catch (err) {
                            setBanner({
                              type: "error",
                              text: "Could not open resume PDF. Please re-upload your PDF and try again."
                            });
                          }
                        }}
                        style={{
                          ...blueButton,
                          padding: "6px 14px",
                          fontSize: "13px"
                        }}
                      >
                        View Resume PDF
                      </button>
                    ) : (
                      "No file uploaded"
                    )}
                  </p>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                    <button style={blueButton} onClick={startEditResume}>
                      Edit Resume
                    </button>
                    <button
                      type="button"
                      style={{ ...buttonStyle, backgroundColor: "#dc3545", color: "white" }}
                      onClick={() => deleteResume(resume)}
                    >
                      Delete Resume
                    </button>
                  </div>

                  <div className="seeker-upload-box">
                    <h3>Upload Resume PDF</h3>
                    <p>Select your resume as a PDF file.</p>

                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleFileChange}
                    />

                    {selectedFile && (
                      <p>
                        <b>Selected File:</b> {selectedFile.name}
                      </p>
                    )}

                    <button
                      style={{
                        ...buttonStyle,
                        background: "#6f42c1",
                        color: "white",
                        marginTop: "12px"
                      }}
                      onClick={uploadResume}
                      disabled={uploading}
                    >
                      {uploading ? "Uploading..." : "Upload Resume"}
                    </button>
                  </div>
                </div>
              );
            })()}
          </section>
        )}

        {page === "profile" && (
          <section>
            <h2>My Profile</h2>
            <p className="seeker-subtitle">
              Keep your candidate profile details up to date. (Your login email remains unchanged.)
            </p>

            {getSeekerId() == null ? (
              <div className="seeker-empty">
                <h3>Job seeker profile not found</h3>
                <p>Please log out and log in again to initialize your profile.</p>
              </div>
            ) : (
              <form onSubmit={saveProfile} style={{ ...cardStyle, maxWidth: "600px" }}>
                <div style={{ marginBottom: "18px" }}>
                  <label><b>Full Name</b></label>
                  <input
                    style={inputStyle}
                    value={profileFullName}
                    onChange={(e) => setProfileFullName(e.target.value)}
                    placeholder="Enter your full name"
                    required
                  />
                </div>
                <div style={{ marginBottom: "20px" }}>
                  <label><b>Contact Email</b></label>
                  <input
                    type="email"
                    style={inputStyle}
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    placeholder="Enter your contact email"
                    required
                  />
                </div>
                <button type="submit" style={greenButton} disabled={savingProfile}>
                  {savingProfile ? "Saving..." : "Save Profile"}
                </button>
              </form>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

export default SeekerDashboard;

