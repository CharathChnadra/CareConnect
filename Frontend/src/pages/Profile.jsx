import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import API from "../services/api";
import "../styles/Login.css";

export default function Profile() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const token = sessionStorage.getItem("careconnect_token");

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    API.get("/auth/profile", {
      signal: controller.signal,
    })
      .then((response) => {
        setUser(response.data.user);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;

        if (err.response?.status === 401) {
          sessionStorage.removeItem("careconnect_token");

          navigate("/login", {
            replace: true,
            state: {
              message: "Your session expired. Please log in again.",
            },
          });
        } else {
          setError("Unable to load your profile. Please try again.");
        }
      });

    return () => controller.abort();
  }, [token, navigate, retry]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  const logout = () => {
    sessionStorage.removeItem("careconnect_token");
    navigate("/login", { replace: true });
  };

  return (
    <main className="login-page">
      <section className="login-container">
        <h1>Your CareConnect account</h1>

        {error ? (
          <>
            <p role="alert">{error}</p>

            <button
              onClick={() => {
                setError("");
                setRetry((n) => n + 1);
              }}
            >
              Try again
            </button>
          </>
        ) : user ? (
          <>
            <h2>Welcome, {user.fullName}</h2>
            <p>Email: {user.email}</p>
            <p>Role: {user.role}</p>
            <p>
              Email verified: {user.emailVerified ? "Yes" : "No"}
            </p>
          </>
        ) : (
          <p role="status">Loading your profile…</p>
        )}

        <button className="login-button" onClick={logout}>
          Log out
        </button>
      </section>
    </main>
  );
}