import ProfileAvatar from "../components/ProfileAvatar";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import API from "../services/api";
import "../styles/Dashboard.css";

export default function PublicProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    API.get(`/auth/users/${id}/profile`, { signal: controller.signal })
      .then(({ data }) => setUser(data.user))
      .catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.message || "Unable to load profile"); });
    return () => controller.abort();
  }, [id]);
  const fields = user ? [["Name", user.fullName], ["Role", user.role], ["Donor Type", user.donorCategory], ["Receiver Category", user.receiverCategory], ["Organization", user.organizationName], ["Organization Type", user.organizationType], ["About", user.organizationDescription], ["City", user.city], ["State", user.state], ["Verification", user.verificationStatus], ["Member Since", user.createdAt && new Date(user.createdAt).toLocaleDateString("en-IN")]] : [];
  return <main className="dashboard-page" style={{ padding: "2rem", minHeight: "100vh" }}>
    <button type="button" onClick={() => navigate(-1)}>← Back</button>
    <section className="cc-profile-card" style={{ maxWidth: 850, margin: "2rem auto" }}>
      <h1>{user?.organizationName || user?.fullName || "User Profile"}</h1>
      {error && <p role="alert">{error}</p>}
      {!user && !error && <p>Loading profile...</p>}
      {user && <ProfileAvatar name={user.fullName || user.organizationName} photo={user.profilePhoto} />}
      <div className="cc-profile-fields">{fields.filter(([,v]) => v).map(([k,v]) => <div key={k}><strong>{k}</strong><span>{v}</span></div>)}</div>
      {user?.organizationWebsite && <p><a href={user.organizationWebsite} target="_blank" rel="noopener noreferrer">Organization website</a></p>}
    </section>
  </main>;
}
