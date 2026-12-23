import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import API_BASE_URL from "./config/api";
import { useAuth } from "./context/AuthContext";
import "./Login.css";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [status, setStatus] = useState(null); // { type: "success"|"warning"|"error", text }
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState("");

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();

  useEffect(() => {
    const verified = searchParams.get("verified");
    if (verified === "true") {
      setStatus({
        type: "success",
        text: "Your email has been verified! You can log in now."
      });
    } else if (verified === "invalid") {
      setStatus({
        type: "warning",
        text: "This verification link is invalid or already used. Please log in or request a new link below."
      });
    }
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);
    setNeedsVerificationEmail("");

    if (!email.trim() || !password) {
      setStatus({
        type: "warning",
        text: "Please enter both your email address and password."
      });
      return;
    }

    if (loading) return;

    setLoading(true);

    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/users/login`,
        {
          email: email.trim(),
          password: password
        },
        {
          headers: {
            "Content-Type": "application/json"
          },
          timeout: 30000
        }
      );

      if (res.data?.success) {
        const role = res.data.role?.toUpperCase();

        if (!["ADMIN", "EMPLOYER", "JOBSEEKER"].includes(role)) {
          setStatus({
            type: "error",
            text: "Your account role could not be recognized. Please contact support."
          });
          return;
        }

        login({
          token: res.data.token,
          email: res.data.email || email.trim(),
          role,
          userId: res.data.userId,
          seekerID: res.data.seekerID,
          employerID: res.data.employerID
        });

        if (role === "ADMIN") {
          navigate("/admin-dashboard");
        } else if (role === "EMPLOYER") {
          navigate("/employer-dashboard");
        } else {
          navigate("/seeker-dashboard");
        }
      } else {
        setStatus({
          type: "error",
          text: res.data?.message || "Invalid email or password."
        });
      }
    } catch (error) {
      console.error("Login error:", error);

      if (error.response) {
        const data = error.response.data;
        const message =
          typeof data === "string"
            ? data
            : data?.message || "Invalid email or password.";

        if (error.response.status === 403 && data?.needsVerification) {
          setNeedsVerificationEmail(data.email || email.trim());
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
          text: "We couldn't reach the server right now. Please check your connection and try again."
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    const targetEmail = (needsVerificationEmail || email).trim();
    if (!targetEmail || resending) return;

    setResending(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/users/resend-verification`,
        { email: targetEmail },
        { timeout: 30000 }
      );
      setStatus({
        type: res.data?.emailSent || res.data?.alreadyVerified ? "success" : "warning",
        text:
          res.data?.message ||
          "If your account is waiting for verification, we'll try sending a link."
      });
    } catch (error) {
      setStatus({
        type: "warning",
        text: "We couldn't resend the verification email right now. Please try again shortly or ask an administrator to verify your account."
      });
    } finally {
      setResending(false);
    }
  };

  const bannerStyle = (type) => ({
    padding: "11px 14px",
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

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-left">
          <div className="overlay">
            <h1>Job Portal</h1>
            <p>
              Find your dream job and connect
              with the right opportunities.
            </p>
          </div>
        </div>

        <div className="login-right">
          <div className="login-box">
            <h1>Welcome</h1>

            <p className="login-subtitle">
              Log in to your account to continue
            </p>

            {status && (
              <div style={bannerStyle(status.type)} role="status">
                <div>{status.text}</div>
                {needsVerificationEmail && (
                  <button
                    type="button"
                    onClick={handleResendVerification}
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

            <form onSubmit={handleSubmit}>
              <div className="input-group">
                <span>👤</span>
                <input
                  type="email"
                  placeholder="Enter Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="password-container">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="show-password-btn"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <div
                className="forgot-password"
                onClick={() => navigate("/forgot-password")}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    navigate("/forgot-password");
                  }
                }}
              >
                Forgot your password?
              </div>

              <button
                type="submit"
                className="login-button"
                disabled={loading}
              >
                {loading ? "Logging in..." : "Log In"}
              </button>
            </form>

            <p className="signup-text">
              Don't have an account?
              <span onClick={() => navigate("/register")}>
                {" "}Sign up!
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
