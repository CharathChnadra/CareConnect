
import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, HeartHandshake } from "lucide-react";
import "../styles/Login.css";

function Login() {
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    console.log("Login Data:", formData);

    alert(
      "Login UI is working! Backend authentication is not connected yet."
    );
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
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <div className="forgot-password">
            <Link to="/forgot-password">Forgot Password?</Link>
          </div>

          <button type="submit" className="login-button">
            Login
          </button>

        </form>

        <div className="login-footer">
          <p>
            Don't have an account? <Link to="/roles">Register Now</Link>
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
