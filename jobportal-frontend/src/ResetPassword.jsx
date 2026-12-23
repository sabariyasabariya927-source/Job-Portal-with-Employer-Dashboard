
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import API_BASE_URL from "./config/api";
import "./Login.css";

function ResetPassword() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const token = searchParams.get("token");

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatus(null);

        if (!token) {
            setStatus({ type: "error", text: "Invalid or missing reset link." });
            return;
        }

        if (newPassword.length < 8) {
            setStatus({ type: "warning", text: "Password must be at least 8 characters long." });
            return;
        }

        if (newPassword !== confirmPassword) {
            setStatus({ type: "warning", text: "Passwords do not match." });
            return;
        }

        setLoading(true);

        try {
            const response = await axios.post(
                `${API_BASE_URL}/api/users/reset-password`,
                {
                    token: token,
                    newPassword: newPassword
                }
            );

            setStatus({ type: "success", text: response.data.message });

            setTimeout(() => navigate("/login"), 2000);

        } catch (error) {
            setStatus({
                type: "error",
                text:
                    error.response?.data?.message ||
                    "Password reset failed. Please request a new reset link."
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-container">
                <div className="login-left">
                    <div className="overlay">
                        <h1>Job Portal</h1>
                        <p>
                            Create a new password.
                            <br />
                            Secure your account.
                        </p>
                    </div>
                </div>

                <div className="login-right">
                    <div className="login-box">
                        <h1>Reset Password</h1>

                        <p className="login-subtitle">
                            Enter your new password.
                        </p>

                        <form onSubmit={handleSubmit}>
                            <div className="password-container">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    placeholder="New password (min 8 characters)"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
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

                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder="Confirm new password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                                style={{ width: "100%", height: "48px", padding: "0 15px", borderRadius: "25px", border: "1px solid #ddd", marginBottom: "18px", outline: "none" }}
                            />

                            <button
                                type="submit"
                                className="login-button"
                                disabled={loading}
                            >
                                {loading ? "Updating..." : "Update Password"}
                            </button>
                        </form>

                        {status && (
                            <p
                                role="status"
                                style={{
                                    padding: "10px 12px",
                                    borderRadius: "8px",
                                    fontSize: "13px",
                                    marginTop: "14px",
                                    backgroundColor: status.type === "success" ? "#e6f7ed" : status.type === "warning" ? "#fff8e1" : "#fdecea",
                                    color: status.type === "success" ? "#146c43" : status.type === "warning" ? "#7a5200" : "#842029",
                                    border: `1px solid ${status.type === "success" ? "#badbcc" : status.type === "warning" ? "#ffe69c" : "#f5c2c7"}`
                                }}
                            >
                                {status.text}
                            </p>
                        )}

                        <button
                            type="button"
                            className="login-button"
                            style={{ marginTop: "12px" }}
                            onClick={() => navigate("/login")}
                        >
                            Back to Login
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ResetPassword;

