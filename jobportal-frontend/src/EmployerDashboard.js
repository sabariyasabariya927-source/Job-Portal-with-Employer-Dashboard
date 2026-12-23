import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import API_BASE_URL from "./config/api";

const API = API_BASE_URL;

function EmployerDashboard() {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [users, setUsers] = useState([]);
  const [jobSeekers, setJobSeekers] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [employerProfile, setEmployerProfile] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedResume, setSelectedResume] = useState(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [salary, setSalary] = useState("");
  const [jobType, setJobType] = useState("");

  const email = localStorage.getItem("email");

  const loadData = useCallback(async () => {
    try {
      const jobsResponse = await axios.get(
        `${API}/api/jobs`
      );

      const applicationsResponse = await axios.get(
        `${API}/api/applications`
      );

      const usersResponse = await axios.get(
        `${API}/api/users`
      );

      const jobSeekersResponse = await axios.get(
        `${API}/api/jobseekers`
      );

      const resumesResponse = await axios.get(
        `${API}/api/resumes`
      );

      const loadedUsers = usersResponse.data || [];

      setJobs(jobsResponse.data || []);
      setApplications(applicationsResponse.data || []);
      setUsers(loadedUsers);
      setJobSeekers(jobSeekersResponse.data || []);
      setResumes(resumesResponse.data || []);

      const matchedUser = email
        ? loadedUsers.find(
            (user) =>
              user.email &&
              String(user.email).trim().toLowerCase() ===
                String(email).trim().toLowerCase()
          ) || null
        : null;

      const matchedUserId = matchedUser
        ? matchedUser.id ?? matchedUser.userID ?? matchedUser.userId
        : null;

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
  }, [email]);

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

    const linkedUser = users.find(
      (user) => String(user.id) === String(seeker.userID)
    );

    return linkedUser?.name || seeker.email || "Unknown Applicant";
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

  const handlePostJob = async (e) => {
    e.preventDefault();

    if (employerId == null) {
      alert("Employer profile not found. Please log out and log in again.");
      return;
    }

    try {
      const newJob = {
        employerID: employerId,
        categoryID: 1,
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        salary: Number(salary),
        jobType: jobType
      };

      console.log("Posting job:", newJob);

      const response = await axios.post(
        `${API}/api/jobs/add`,
        newJob,
        {
          headers: {
            "Content-Type": "application/json"
          }
        }
      );

      console.log("Job response:", response.data);

      alert("Job Posted Successfully!");

      setTitle("");
      setDescription("");
      setLocation("");
      setSalary("");
      setJobType("");

      setShowForm(false);

      await loadData();

    } catch (error) {
      console.error("Error posting job:", error);

      if (error.response) {
        console.error("Status:", error.response.status);
        console.error("Data:", error.response.data);

        alert(
          "Job posting failed!\n\nBackend Error:\n" +
          JSON.stringify(error.response.data)
        );
      } else if (error.request) {
        alert(
          "Job posting failed!\n\nBackend is not reachable.\nMake sure Spring Boot is running on port 8081."
        );
      } else {
        alert(
          "Job posting failed!\n\n" +
          error.message
        );
      }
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
    localStorage.removeItem("email");
    localStorage.removeItem("role");
    localStorage.removeItem("isLoggedIn");

    window.location.href = "/";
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

      <div style={{ padding: "30px" }}>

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
            onClick={() => setShowForm(!showForm)}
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
              📝 Post New Job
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
                Post Job
              </button>

              <button
                type="button"
                onClick={() =>
                  setShowForm(false)
                }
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
              "repeat(4, 1fr)",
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
              </tr>
            </thead>

            <tbody>

              {employerJobs.map((job) => (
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

                </tr>
              ))}

            </tbody>

          </table>

        </div>

        <div style={sectionStyle}>

          <h2>
            📄 Recent Applications
          </h2>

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

                  <a
                    href={`${API}${selectedResume.filePath}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View Resume 📄
                  </a>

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
