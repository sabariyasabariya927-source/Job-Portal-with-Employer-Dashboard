import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import API_BASE_URL from "./config/api";
import "./Register.css";

function Register() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState("JOBSEEKER");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [status, setStatus] = useState(null); // { type, text }
  const [registeredResult, setRegisteredResult] = useState(null); // { email, emailSent, message }
  const [unverifiedEmail, setUnverifiedEmail] = useState("");

  const handleRegister = async (e) => {
    e.preventDefault();
    if (loading) return;

    setStatus(null);
    setUnverifiedEmail("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setStatus({ type: "warning", text: "Please fill in all fields." });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStatus({ type: "warning", text: "Please enter a valid email address." });
      return;
    }

    if (password.length < 8) {
      setStatus({
        type: "warning",
        text: "Password must be at least 8 characters long."
      });
      return;
    }

    if (password !== confirmPassword) {
      setStatus({
        type: "warning",
        text: "Passwords do not match. Please re-enter them."
      });
      return;
    }

    setLoading(true);

    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/users/register`,
        {
          name: trimmedName,
          email: trimmedEmail,
          password,
          role
        },
        {
          headers: { "Content-Type": "application/json" },
          timeout: 30000
        }
      );

      if (res.data?.success) {
        setRegisteredResult({
          email: trimmedEmail,
          emailSent: Boolean(res.data.emailSent),
          message:
            res.data.message ||
            "Your account has been created. Please verify your email before logging in."
        });
      } else {
        setStatus({
          type: "warning",
          text: res.data?.message || "Please check your details and try again."
        });
      }
    } catch (error) {
      console.error("Registration error:", error);

      if (error.response) {
        const data = error.response.data;
        const message =
          typeof data === "string"
            ? data
            : data?.message || "Please check your details and try again.";

        if (data?.needsVerification) {
          setUnverifiedEmail(trimmedEmail);
          setStatus({ type: "warning", text: message });
        } else {
          setStatus({ type: "error", text: message });
        }
      } else if (error.code === "ECONNABORTED") {
        setStatus({
          type: "error",
          text: "The server took too long to respond. Please try again in a moment."
        });
      } else {
        setStatus({
          type: "error",
          text: "We couldn't reach the server right now. Please try again shortly."
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async (targetEmail) => {
    const cleanEmail = (targetEmail || registeredResult?.email || unverifiedEmail || email).trim();
    if (!cleanEmail || resending) return;

    setResending(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/users/resend-verification`,
        { email: cleanEmail },
        { timeout: 30000 }
      );

      const ok = Boolean(res.data?.emailSent || res.data?.alreadyVerified);
      setStatus({
        type: ok ? "success" : "warning",
        text:
          res.data?.message ||
          "We tried resending your verification link. Please check your inbox shortly."
      });
      if (registeredResult && res.data?.emailSent) {
        setRegisteredResult({ ...registeredResult, emailSent: true });
      }
    } catch (error) {
      setStatus({
        type: "warning",
        text: "We couldn't deliver the verification email right now. Please try again in a few minutes or ask an administrator to verify your account."
      });
    } finally {
      setResending(false);
    }
  };

  const bannerStyle = (type) => ({
    padding: "12px 14px",
    borderRadius: "10px",
    marginBottom: "16px",
    fontSize: "13px",
    lineHeight: 1.5,
    backgroundColor:
      type === "success" ? "#e6f7ed" : type === "warning" ? "#fff8e1" : "#fdecea",
    color:
      type === "success" ? "#146c43" : type === "warning" ? "#7a5200" : "#842029",
    border: `1px solid ${
      type === "success" ? "#badbcc" : type === "warning" ? "#ffe69c" : "#f5c2c7"
    }`
  });

  if (registeredResult) {
    return (
      <div className="auth-container">
        <div className="auth-box">
          <h2>{registeredResult.emailSent ? "Check Your Email" : "Account Created"}</h2>

          <div style={bannerStyle(registeredResult.emailSent ? "success" : "warning")} role="status">
            {registeredResult.message}
          </div>

          <p style={{ color: "#475569", marginBottom: "16px", lineHeight: 1.5 }}>
            Registered email: <strong>{registeredResult.email}</strong>
          </p>

          {status && (
            <div style={bannerStyle(status.type)} role="status">
              {status.text}
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <button
              type="button"
              onClick={() => handleResend(registeredResult.email)}
              disabled={resending}
              style={{
                height: "44px",
                borderRadius: "25px",
                border: "1px solid #087f75",
                background: "white",
                color: "#087f75",
                fontWeight: "600",
                cursor: resending ? "not-allowed" : "pointer"
              }}
            >
              {resending ? "Sending..." : "Resend Verification Email"}
            </button>

            <button
              type="button"
              onClick={() => navigate("/login")}
              style={{
                height: "44px",
                borderRadius: "25px",
                border: "none",
                background: "#2fcbbd",
                color: "white",
                fontWeight: "600",
                fontSize: "15px",
                cursor: "pointer"
              }}
            >
              Go to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-box">
        <h2>Create Account</h2>

        {status && (
          <div style={bannerStyle(status.type)} role="status">
            <div>{status.text}</div>
            {unverifiedEmail && (
              <button
                type="button"
                onClick={() => handleResend(unverifiedEmail)}
                disabled={resending}
                style={{
                  marginTop: "8px",
                  background: "#087f75",
                  color: "white",
                  border: "none",
                  borderRadius: "16px",
                  padding: "6px 14px",
                  fontSize: "12px",
                  fontWeight: "600",
                  cursor: resending ? "not-allowed" : "pointer"
                }}
              >
                {resending ? "Sending..." : "Resend Verification Email"}
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleRegister}>
          <input
            type="text"
            placeholder="Full Name / Company Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
          />

          <input
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          <div style={{ position: "relative" }}>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Password (min 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
              style={{ width: "100%", paddingRight: "65px", boxSizing: "border-box" }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={{
                position: "absolute",
                right: "14px",
                top: "50%",
                transform: "translateY(-50%)",
                border: "none",
                background: "transparent",
                color: "#087f75",
                fontSize: "12px",
                fontWeight: "600",
                cursor: "pointer"
              }}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          <input
            type={showPassword ? "text" : "password"}
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />

          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-label="Account role"
          >
            <option value="JOBSEEKER">Job Seeker</option>
            <option value="EMPLOYER">Employer</option>
          </select>

          <button type="submit" disabled={loading}>
            {loading ? "Creating..." : "Register"}
          </button>
        </form>

        <p>
          Already have an account?{" "}
          <button
            type="button"
            className="link-button"
            onClick={() => navigate("/login")}
          >
            Login
          </button>
        </p>
      </div>
    </div>
  );
}

export default Register;
