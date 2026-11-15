import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import API from "../services/api";
import "../styles/Login.css";

export default function VerifyOTP() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [email, setEmail] = useState(params.get("email") || "");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event, resend = false) {
    event.preventDefault();

    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const normalizedEmail = email.trim().toLowerCase();

      const response = await API.post(
        resend ? "/auth/resend-otp" : "/auth/verify-otp",
        resend
          ? { email: normalizedEmail }
          : { email: normalizedEmail, otp }
      );

      if (resend) {
        setMessage(response.data.message);
      } else {
        navigate("/login", {
          replace: true,
          state: {
            message: "Email verified. You can now log in.",
          },
        });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to reach the server. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-container">
        <div className="login-header">
          <h1>Verify your email</h1>
          <p>
            Enter the six-digit code sent to your email.
            It expires after five minutes.
          </p>
        </div>

        <form className="login-form" onSubmit={submit}>
          <div className="form-group">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
            />
          </div>

          <div className="form-group">
            <label htmlFor="otp">Verification code</label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, ""))
              }
              disabled={busy}
            />
          </div>

          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}

          <button
            className="login-button"
            type="submit"
            disabled={busy}
          >
            {busy ? "Please wait…" : "Verify email"}
          </button>
        </form>

        <form
          className="login-form"
          onSubmit={(e) => submit(e, true)}
        >
          <button
            type="submit"
            disabled={
              busy ||
              !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
            }
          >
            Resend code
          </button>
        </form>

        <p className="login-back">
          <Link to="/login">Back to login</Link>
        </p>
      </section>
    </main>
  );
}