import axios from "axios";

const API_BASE_URL = (
  process.env.REACT_APP_API_URL ||
  "https://job-portal-backend-932n.onrender.com"
).replace(/\/+$/, "");

// Attach JWT Bearer token automatically on requests to our backend API
axios.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    const url = String(config.url || "");
    const isApiCall = url.startsWith(API_BASE_URL) || url.startsWith("/api/");
    if (token && isApiCall) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Clear stale session and redirect to /login on 401 from protected endpoints
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const reqUrl = String(error.config?.url || "");
    const isAuthEndpoint =
      reqUrl.includes("/api/users/login") ||
      reqUrl.includes("/api/users/register") ||
      reqUrl.includes("/api/users/forgot-password") ||
      reqUrl.includes("/api/users/reset-password") ||
      reqUrl.includes("/api/users/resend-verification");

    if (status === 401 && !isAuthEndpoint) {
      localStorage.removeItem("token");
      localStorage.removeItem("email");
      localStorage.removeItem("role");
      localStorage.removeItem("userId");
      localStorage.removeItem("seekerID");
      localStorage.removeItem("employerID");
      localStorage.removeItem("isLoggedIn");
      if (window.location.pathname !== "/login" && window.location.pathname !== "/") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export async function openResumePdf(resumeID) {
  const response = await axios.get(
    `${API_BASE_URL}/api/resumes/${resumeID}/view`,
    { responseType: "blob" }
  );
  const blobUrl = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
  window.open(blobUrl, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

export default API_BASE_URL;
