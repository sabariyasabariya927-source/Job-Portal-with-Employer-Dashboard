const API_BASE_URL = (
  process.env.REACT_APP_API_URL ||
  "https://job-portal-backend-932n.onrender.com"
).replace(/\/+$/, "");

export default API_BASE_URL;
