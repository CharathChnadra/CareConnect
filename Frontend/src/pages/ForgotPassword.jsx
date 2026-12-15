
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, HeartHandshake } from "lucide-react";
import API from "../services/api.js";
import "../styles/ForgotPassword.css";

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const getError = (err) =>
    err.response?.data?.message ||
    err.message ||
    "Something went wrong. Please try again.";

  const sendResetOTP = async (e) => {
    e?.preventDefault();

    if (loading) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await API.post("/auth/forgot-password", {
        email: normalizedEmail
      });

      if (!response.data?.success) {
        throw new Error("Unable to request OTP.");
      }

      setEmail(normalizedEmail);
      setOtp("");
      setResetToken("");
      setMessage(response.data.message);
      setStep(2);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await API.post("/auth/verify-reset-otp", {
        email,
        otp
      });

      if (!response.data?.success || !response.data?.resetToken) {
        throw new Error("Invalid OTP verification response.");
      }

      setResetToken(response.data.resetToken);
      setOtp("");
      setMessage("Email verified. Create your new password.");
      setStep(3);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!resetToken) {
      setError("Verification expired. Please request a new OTP.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await API.post("/auth/reset-password", {
        email,
        resetToken,
        password,
        confirmPassword
      });

      if (!response.data?.success) {
        throw new Error("Password reset failed.");
      }

      setResetToken("");
      setPassword("");
      setConfirmPassword("");

      navigate("/login", {
        replace: true,
        state: {
          message: "Password reset successfully. Login with your new password."
        }
      });
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-page">
      <div className="forgot-container">
        <div className="forgot-brand">
          <HeartHandshake size={42} />
          <h1>CareConnect</h1>
          <p>Give with love. Make a difference.</p>
        </div>

        <div className="forgot-header">
          <h2>
            {step === 1
              ? "Forgot Password?"
              : step === 2
              ? "Verify Your Email"
              : "Reset Password"}
          </h2>

          <p>
            {step === 1
              ? "Enter your registered email to receive a verification code."
              : step === 2
              ? "Enter the 6-digit OTP sent to your email."
              : "Create a new password for your CareConnect account."}
          </p>
        </div>

        {message && (
          <p className="forgot-success" role="status">
            {message}
          </p>
        )}

        {error && (
          <p className="forgot-error" role="alert">
            {error}
          </p>
        )}

        {step === 1 && (
          <form onSubmit={sendResetOTP} className="forgot-form">
            <div className="forgot-group">
              <label htmlFor="forgot-email">Email Address</label>
              <input
                id="forgot-email"
                type="email"
                placeholder="Enter your registered email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <button type="submit" disabled={loading}>
              {loading ? "Sending OTP..." : "Send OTP"}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={verifyOTP} className="forgot-form">
            <p className="forgot-email-note">{email}</p>

            <div className="forgot-group">
              <label htmlFor="forgot-otp">Verification Code</label>
              <input
                id="forgot-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, ""))
                }
                required
              />
            </div>

            <button type="submit" disabled={loading}>
              {loading ? "Verifying..." : "Verify OTP"}
            </button>

            <button
              type="button"
              className="forgot-text-button"
              onClick={() => sendResetOTP()}
              disabled={loading}
            >
              Resend OTP
            </button>

            <button
              type="button"
              className="forgot-text-button"
              onClick={() => {
                setStep(1);
                setError("");
                setMessage("");
              }}
            >
              Change Email
            </button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={resetPassword} className="forgot-form">
            <div className="forgot-group">
              <label htmlFor="new-password">New Password</label>

              <div className="forgot-password-input">
                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <div className="forgot-group">
              <label htmlFor="confirm-new-password">Confirm Password</label>

              <div className="forgot-password-input">
                <input
                  id="confirm-new-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword(!showConfirmPassword)
                  }
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                >
                  {showConfirmPassword
                    ? <EyeOff size={19} />
                    : <Eye size={19} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading}>
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </form>
        )}

        <div className="forgot-footer">
          <Link to="/login">← Back to Login</Link>
        </div>
      </div>
    </div>
  );
}
