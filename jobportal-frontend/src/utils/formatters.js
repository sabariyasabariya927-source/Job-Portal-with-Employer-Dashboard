export function formatDate(date) {
  if (!date) return "Not available";
  try {
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return "Not available";
    return parsed.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  } catch {
    return "Not available";
  }
}

export function getStatusBadgeStyle(status) {
  const normalized = String(status || "Applied").trim().toLowerCase();

  if (normalized === "under review") {
    return { backgroundColor: "#fff3cd", color: "#856404" };
  }
  if (normalized === "shortlisted") {
    return { backgroundColor: "#e0f2fe", color: "#0369a1" };
  }
  if (normalized === "selected") {
    return { backgroundColor: "#d9f5e5", color: "#146c43" };
  }
  if (normalized === "rejected") {
    return { backgroundColor: "#f8d7da", color: "#842029" };
  }
  // Applied / default
  return { backgroundColor: "#e8f0fe", color: "#3157a4" };
}

export function extractErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  const data = error?.response?.data;
  if (typeof data === "string" && data.trim()) {
    return data.trim();
  }
  if (data && typeof data === "object" && typeof data.message === "string" && data.message.trim()) {
    return data.message.trim();
  }
  if (error?.code === "ECONNABORTED") {
    return "The server took too long to respond. Please try again.";
  }
  return fallback;
}
