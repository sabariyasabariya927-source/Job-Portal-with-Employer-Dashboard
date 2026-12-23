
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import API_BASE_URL from "./config/api";
import "./Login.css";

function ForgotPassword() {
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatus(null);
        setLoading(true);

        try {
            const response = await axios.post(
                `${API_BASE_URL}/api/users/forgot-password`,
                { email: email.trim() }
            );

            const isError = response.data?.success === false;
            setStatus({
                type: isError ? "warning" : "success",
                text: response.data.message
            });
        } catch (error) {
            setStatus({
                type: "error",
                text:
                    error.response?.data?.message ||
                    "We could not process your request right now. Please try again."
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
                            Reset your password.
                            <br />
                            Get back to your account.
                        </p>
                    </div>
                </div>

                <div className="login-right">
                    <div className="login-box">
                        <h1>Password Reset</h1>

                        <p className="login-subtitle">
                            Enter your registered email address.
                        </p>

                        <form onSubmit={handleSubmit}>
                            <input
                                type="email"
                                placeholder="Enter your email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />

                            <button
                                type="submit"
                                className="login-button"
                                disabled={loading}
                            >
                                {loading ? "Sending..." : "Send Reset Link"}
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

export default ForgotPassword;

