
import { useState } from "react";
import {
  Link,
  useNavigate,
  useLocation
} from "react-router-dom";
import {
  Eye,
  EyeOff,
  HeartHandshake
} from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";

import { loginUser } from "../services/authService.js";
import api from "../services/api";
import "../styles/Login.css";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    password: ""
  });

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));

    setError("");
    setNeedsVerification(false);
  };

  // Shared authentication handling for both login methods.
  const completeLogin = (data) => {
    if (!data?.success || !data?.token || !data?.user) {
      throw new Error("Invalid login response.");
    }

    if (!["Donor", "Receiver"].includes(data.user.role)) {
      throw new Error("Invalid user role.");
    }

    sessionStorage.setItem("careconnect_token", data.token);
    sessionStorage.setItem(
      "careconnect_user",
      JSON.stringify(data.user)
    );

    if (data.user.role === "Donor") {
      navigate("/donor/dashboard", { replace: true });
    } else {
      navigate("/receiver/dashboard", { replace: true });
    }
  };

  const handleLoginError = (err) => {
    console.error("Login failed:", err);

    sessionStorage.removeItem("careconnect_token");
    sessionStorage.removeItem("careconnect_user");

    const message =
      err.response?.data?.message ||
      err.message ||
      "Unable to login. Please try again.";

    setError(message);

    setNeedsVerification(
      err.response?.status === 403 &&
      message.toLowerCase().includes("verify")
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading || googleLoading) return;

    setError("");
    setNeedsVerification(false);

    const email = formData.email.trim().toLowerCase();

    if (!email || !formData.password) {
      setError("Email and password are required.");
      return;
    }

    setLoading(true);

    try {
      const data = await loginUser(email, formData.password);
      completeLogin(data);
    } catch (err) {
      handleLoginError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    if (loading || googleLoading) return;

    setError("");
    setNeedsVerification(false);

    if (!credentialResponse.credential) {
      setError("Google did not return a credential.");
      return;
    }

    setGoogleLoading(true);

    try {
      const response = await api.post("/auth/google", {
        credential: credentialResponse.credential
      });

      completeLogin(response.data);
    } catch (err) {
      handleLoginError(err);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">

        <div className="login-brand">
          <HeartHandshake size={42} />
          <h1>CareConnect</h1>
          <p>Give with love. Make a difference.</p>
        </div>

        <div className="login-header">
          <h2>Welcome Back!</h2>
          <p>Login to continue your journey of giving.</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              type="email"
              id="email"
              name="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>

            <div className="password-input">
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                name="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                {showPassword ? (
                  <EyeOff size={20} />
                ) : (
                  <Eye size={20} />
                )}
              </button>
            </div>
          </div>

          <div className="forgot-password-link">
            <Link to="/forgot-password">Forgot Password?</Link>
          </div>

          {location.state?.message && (
            <p role="status">{location.state.message}</p>
          )}

          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}

          {needsVerification && (
            <Link
              to={`/verify-otp?email=${encodeURIComponent(
                formData.email.trim().toLowerCase()
              )}`}
            >
              Verify your email
            </Link>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={loading || googleLoading}
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <div className="google-login-section">
          <div className="login-divider">
            <span>OR</span>
          </div>

          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={() =>
              setError("Google sign-in was unsuccessful.")
            }
            theme="outline"
            size="large"
            shape="rectangular"
            text="continue_with"
            width="300"
          />

          {googleLoading && (
            <p role="status">Signing in with Google...</p>
          )}
        </div>

        <div className="login-footer">
          <p>
            Don't have an account?{" "}
            <Link to="/roles">Register Now</Link>
          </p>
        </div>

        <div className="login-back">
          <Link to="/">← Back to Home</Link>
        </div>

      </div>
    </div>
  );
}

export default Login;
