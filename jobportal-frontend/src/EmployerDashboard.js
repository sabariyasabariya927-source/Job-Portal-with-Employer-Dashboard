import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import API_BASE_URL, { openResumePdf } from "./config/api";
import { useAuth } from "./context/AuthContext";
import { useNavigate } from "react-router-dom";

const API = API_BASE_URL;

function EmployerDashboard() {
  const navigate = useNavigate();
  const { logout: authLogout } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [jobSeekers, setJobSeekers] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [employerProfile, setEmployerProfile] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingJobId, setEditingJobId] = useState(null);
  const [selectedResume, setSelectedResume] = useState(null);
  const [banner, setBanner] = useState(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [salary, setSalary] = useState("");
  const [jobType, setJobType] = useState("");
  const [categoryID, setCategoryID] = useState("");

  const loadData = useCallback(async () => {
    try {
      const jobsResponse = await axios.get(
        `${API}/api/jobs`
      );

      const applicationsResponse = await axios.get(
        `${API}/api/applications`
      );

      const meResponse = await axios.get(
        `${API}/api/users/me`
      );

      const jobSeekersResponse = await axios.get(
        `${API}/api/jobseekers`
      );

      const resumesResponse = await axios.get(
        `${API}/api/resumes`
      );

      const categoriesResponse = await axios.get(
        `${API}/api/categories`
      );

      const me = meResponse.data || null;

      setJobs(jobsResponse.data || []);
      setApplications(applicationsResponse.data || []);
      setJobSeekers(jobSeekersResponse.data || []);
      setResumes(resumesResponse.data || []);
      setCategories(categoriesResponse.data || []);

      const matchedUserId = me ? me.id ?? me.userID ?? me.userId : null;

      if (matchedUserId != null) {
        try {
          const employerResponse = await axios.get(
            `${API}/api/employers/user/${matchedUserId}`
          );
          setEmployerProfile(employerResponse.data || null);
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

  const employerJobs =
    employerId != null
      ? jobs.filter(
          (job) => String(job.employerID) === String(employerId)
        )
      : [];

  const employerJobIds = new Set(
    employerJobs.map((job) => String(job.jobID))
  );

  const employerApplications = applications.filter((application) =>
    employerJobIds.has(String(application.jobID))
  );

  const getJobTitle = (jobID) => {
    const job = jobs.find(
      (job) => String(job.jobID) === String(jobID)
    );

    return job ? job.title : "Unknown Job";
  };

  const getApplicantName = (seekerID) => {
    const seeker = jobSeekers.find(
      (item) => String(item.seekerID) === String(seekerID)
    );

    if (!seeker) {
      return "Unknown Applicant";
    }

    if (seeker.fullName) {
      return seeker.fullName;
    }

    return seeker.email || "Unknown Applicant";
  };

  const getResume = (application) => {
    if (!application) return null;

    if (application.resumeID != null) {
      return (
        resumes.find(
          (resume) =>
            String(resume.resumeID) === String(application.resumeID)
        ) || null
      );
    }

    return (
      resumes.find(
        (resume) =>
          String(resume.seekerID) === String(application.seekerID)
      ) || null
    );
  };

  const viewResume = (application) => {
    const resume = getResume(application);

    if (resume) {
      setSelectedResume(resume);
    } else {
      alert("Resume not found!");
    }
  };

  const getStatusCount = (status) => {
    return employerApplications.filter(
      (application) => application.status === status
    ).length;
  };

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
      setBanner({ type: "error", text: "Could not delete the job. Please try again." });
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

    try {
      const payload = {
        employerID: employerId,
        categoryID: categoryID ? Number(categoryID) : (categories[0]?.categoryID ?? 1),
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        salary: Number(salary),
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
        text: "Could not save the job right now. Please check your details and try again."
      });
    }
  };

  const handleStatusChange = async (
    applicationID,
    status
  ) => {
    try {
      await axios.patch(
        `${API}/api/applications/${applicationID}/status`,
        status,
        {
          headers: {
            "Content-Type": "text/plain"
          }
        }
      );

      alert("Status updated successfully!");

      await loadData();

    } catch (error) {
      console.error("Status update error:", error);

      if (error.response) {
        alert(
          "Status update failed!\n\n" +
          JSON.stringify(error.response.data)
        );
      } else {
        alert("Status update failed!");
      }
    }
  };

  const handleLogout = () => {
    authLogout();
    navigate("/login");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#f4f6f9"
      }}
    >

      <div
        style={{
          backgroundColor: "#17232d",
          color: "white",
          padding: "20px 30px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>
            💼 JobPortal
          </h1>

          <p
            style={{
              margin: "5px 0",
              color: "#b8c1c8"
            }}
          >
            Employer Dashboard
          </p>
        </div>

        <button
          onClick={handleLogout}
          style={{
            backgroundColor: "#dc3545",
            color: "white",
            border: "none",
            padding: "10px 18px",
            borderRadius: "6px",
            cursor: "pointer",
            fontWeight: "bold"
          }}
        >
          Logout
        </button>
      </div>

      <div style={{ padding: "24px" }}>

        {banner && (
          <div
            role="status"
            style={{
              backgroundColor:
                banner.type === "success" ? "#e6f7ed" : banner.type === "warning" ? "#fff8e1" : "#fdecea",
              color:
                banner.type === "success" ? "#146c43" : banner.type === "warning" ? "#7a5200" : "#842029",
              border: `1px solid ${
                banner.type === "success" ? "#badbcc" : banner.type === "warning" ? "#ffe69c" : "#f5c2c7"
              }`,
              padding: "12px 16px",
              borderRadius: "8px",
              marginBottom: "18px"
            }}
          >
            {banner.text}
          </div>
        )}

        {employerId == null && (
          <div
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

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}
        >
          <h2>
            Welcome Employer 👋
          </h2>

          <button
            onClick={() => {
              if (showForm && editingJobId == null) {
                resetJobForm();
              } else {
                resetJobForm();
                setShowForm(true);
              }
            }}
            style={{
              backgroundColor: "#198754",
              color: "white",
              border: "none",
              padding: "12px 20px",
              borderRadius: "6px",
              cursor: "pointer",
              fontWeight: "bold"
            }}
          >
            + Post New Job
          </button>
        </div>

        {showForm && (
          <div
            style={{
              backgroundColor: "white",
              padding: "25px",
              marginTop: "20px",
              borderRadius: "10px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
            }}
          >
            <h2>
              {editingJobId != null ? "✏️ Edit Job" : "📝 Post New Job"}
            </h2>

            <form onSubmit={handlePostJob}>

              <input
                type="text"
                placeholder="Job Title"
                value={title}
                onChange={(e) =>
                  setTitle(e.target.value)
                }
                required
                style={inputStyle}
              />

              <textarea
                placeholder="Job Description"
                value={description}
                onChange={(e) =>
                  setDescription(e.target.value)
                }
                required
                style={{
                  ...inputStyle,
                  height: "100px"
                }}
              />

              <input
                type="text"
                placeholder="Location"
                value={location}
                onChange={(e) =>
                  setLocation(e.target.value)
                }
                required
                style={inputStyle}
              />

              <input
                type="number"
                placeholder="Salary"
                value={salary}
                onChange={(e) =>
                  setSalary(e.target.value)
                }
                required
                style={inputStyle}
              />

              {categories.length > 0 && (
                <select
                  value={categoryID}
                  onChange={(e) => setCategoryID(e.target.value)}
                  style={inputStyle}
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
                onChange={(e) =>
                  setJobType(e.target.value)
                }
                required
                style={inputStyle}
              >
                <option value="">
                  Select Job Type
                </option>

                <option value="Full Time">
                  Full Time
                </option>

                <option value="Part Time">
                  Part Time
                </option>

                <option value="Internship">
                  Internship
                </option>

                <option value="Contract">
                  Contract
                </option>
              </select>

              <button
                type="submit"
                style={{
                  backgroundColor: "#0d6efd",
                  color: "white",
                  border: "none",
                  padding: "12px 25px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: "bold",
                  marginRight: "10px"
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

            </form>
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "20px",
            marginTop: "25px"
          }}
        >

          <div style={cardStyle}>
            <h3>Total Jobs</h3>
            <h1>{employerJobs.length}</h1>
          </div>

          <div style={cardStyle}>
            <h3>Total Applications</h3>
            <h1>{employerApplications.length}</h1>
          </div>

          <div style={cardStyle}>
            <h3>Applied</h3>
            <h1>
              {getStatusCount("Applied")}
            </h1>
          </div>

          <div style={cardStyle}>
            <h3>Under Review</h3>
            <h1>
              {getStatusCount("Under Review")}
            </h1>
          </div>

        </div>

        <div style={sectionStyle}>

          <h2>
            📋 Posted Jobs
          </h2>

          <div style={{ overflowX: "auto" }}>
          <table style={tableStyle}>

            <thead>
              <tr
                style={{
                  backgroundColor: "#17232d",
                  color: "white"
                }}
              >
                <th style={thStyle}>ID</th>
                <th style={thStyle}>
                  Job Title
                </th>
                <th style={thStyle}>
                  Location
                </th>
                <th style={thStyle}>
                  Salary
                </th>
                <th style={thStyle}>
                  Job Type
                </th>
                <th style={thStyle}>
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>

              {employerJobs.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ ...tdStyle, textAlign: "center", color: "#64748b" }}>
                    No jobs posted yet. Click &ldquo;+ Post New Job&rdquo; to create your first listing.
                  </td>
                </tr>
              ) : employerJobs.map((job) => (
                <tr key={job.jobID}>

                  <td style={tdStyle}>
                    {job.jobID}
                  </td>

                  <td style={tdStyle}>
                    {job.title}
                  </td>

                  <td style={tdStyle}>
                    {job.location}
                  </td>

                  <td style={tdStyle}>
                    ₹{job.salary}
                  </td>

                  <td style={tdStyle}>
                    {job.jobType ||
                      "Not Specified"}
                  </td>

                  <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>
                    <button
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
              ))}

            </tbody>

          </table>
          </div>

        </div>

        <div style={sectionStyle}>

          <h2>
            📄 Recent Applications
          </h2>

          <div style={{ overflowX: "auto" }}>
          <table style={tableStyle}>

            <thead>

              <tr
                style={{
                  backgroundColor: "#17232d",
                  color: "white"
                }}
              >

                <th style={thStyle}>
                  Application ID
                </th>

                <th style={thStyle}>
                  Job
                </th>

                <th style={thStyle}>
                  Applicant Name
                </th>

                <th style={thStyle}>
                  Status
                </th>

                <th style={thStyle}>
                  Resume
                </th>

              </tr>

            </thead>

            <tbody>

              {employerApplications.map(
                (application) => (

                  <tr
                    key={
                      application.applicationID
                    }
                  >

                    <td style={tdStyle}>
                      {
                        application.applicationID
                      }
                    </td>

                    <td style={tdStyle}>
                      {getJobTitle(
                        application.jobID
                      )}
                    </td>

                    <td style={tdStyle}>
                      {getApplicantName(
                        application.seekerID
                      )}
                    </td>

                    <td style={tdStyle}>

                      <select
                        value={
                          application.status
                        }
                        onChange={(e) =>
                          handleStatusChange(
                            application.applicationID,
                            e.target.value
                          )
                        }
                        style={{
                          padding: "8px",
                          borderRadius: "5px",
                          border:
                            "1px solid #ccc",
                          cursor: "pointer"
                        }}
                      >

                        <option value="Applied">
                          Applied
                        </option>

                        <option value="Under Review">
                          Under Review
                        </option>

                        <option value="Shortlisted">
                          Shortlisted
                        </option>

                        <option value="Selected">
                          Selected
                        </option>

                        <option value="Rejected">
                          Rejected
                        </option>

                      </select>

                    </td>

                    <td style={tdStyle}>

                      <button
                        onClick={() =>
                          viewResume(application)
                        }
                        style={{
                          backgroundColor:
                            "#0d6efd",
                          color: "white",
                          border: "none",
                          padding:
                            "8px 14px",
                          borderRadius: "5px",
                          cursor: "pointer",
                          fontWeight: "bold"
                        }}
                      >
                        View Resume
                      </button>

                    </td>

                  </tr>
                )
              )}

            </tbody>

          </table>
          </div>

        </div>

        {selectedResume && (

          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              backgroundColor:
                "rgba(0,0,0,0.5)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center"
            }}
          >

            <div
              style={{
                backgroundColor: "white",
                width: "500px",
                padding: "30px",
                borderRadius: "12px",
                boxShadow:
                  "0 4px 15px rgba(0,0,0,0.3)"
              }}
            >

              <h2>
                📄 Applicant Resume
              </h2>

              <p>
                <strong>
                  Applicant:
                </strong>{" "}
                {getApplicantName(
                  selectedResume.seekerID
                )}
              </p>

              <p>
                <strong>
                  Education:
                </strong>{" "}
                {selectedResume.education}
              </p>

              <p>
                <strong>
                  Skills:
                </strong>{" "}
                {selectedResume.skills}
              </p>

              <p>
                <strong>
                  Experience:
                </strong>{" "}
                {selectedResume.experience}
              </p>

              <p>
                <strong>
                  Resume File:
                </strong>{" "}

                {selectedResume.filePath ? (

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await openResumePdf(selectedResume.resumeID);
                      } catch (err) {
                        setBanner({
                          type: "error",
                          text: "Could not open the candidate's resume PDF right now."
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
                onClick={() =>
                  setSelectedResume(null)
                }
                style={{
                  backgroundColor: "#dc3545",
                  color: "white",
                  border: "none",
                  padding: "10px 20px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: "bold"
                }}
              >
                Close
              </button>

            </div>

          </div>

        )}

      </div>

    </div>
  );
}

const inputStyle = {
  width: "100%",
  padding: "12px",
  marginBottom: "15px",
  border: "1px solid #ccc",
  borderRadius: "6px",
  boxSizing: "border-box",
  fontSize: "14px"
};

const cardStyle = {
  backgroundColor: "white",
  padding: "25px",
  borderRadius: "10px",
  boxShadow:
    "0 2px 8px rgba(0,0,0,0.1)"
};

const sectionStyle = {
  backgroundColor: "white",
  marginTop: "30px",
  padding: "25px",
  borderRadius: "10px",
  boxShadow:
    "0 2px 8px rgba(0,0,0,0.1)"
};

const tableStyle = {
  width: "100%",
  borderCollapse: "collapse",
  marginTop: "15px"
};

const thStyle = {
  padding: "12px",
  textAlign: "left"
};

const tdStyle = {
  padding: "12px",
  borderBottom:
    "1px solid #ddd"
};

export default EmployerDashboard;
