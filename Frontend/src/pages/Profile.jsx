import ProfileAvatar from "../components/ProfileAvatar";
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import API from "../services/api";
import DashboardSidebar from "../components/DashboardSidebar";
import "../styles/Dashboard.css";

export default function Profile() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem("careconnect_token");
  const [user, setUser] = useState(null);
  const [donations, setDonations] = useState([]);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState({});
  const [emailStep, setEmailStep] = useState("edit");
  const [otp, setOtp] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMessage, setEmailMessage] = useState("");
  const syncUser = account => {
    setUser(account);
    sessionStorage.setItem("careconnect_user", JSON.stringify(account));
  };
  const sendEmailVerification = async () => {
    setEmailBusy(true); setError(""); setEmailMessage("");
    try {
      const { data } = await API.post("/auth/profile/email/request", { email: draft.email.trim() });
      setEmailStep("otp"); setOtp(""); setEmailMessage(data.message);
    } catch (err) { setError(err.response?.data?.message || "Unable to send verification OTP"); }
    finally { setEmailBusy(false); }
  };
  const verifyNewEmail = async () => {
    setEmailBusy(true); setError("");
    try {
      const { data } = await API.post("/auth/profile/email/verify", { email: draft.email.trim(), otp: otp.trim() });
      syncUser(data.user); setEditing(false); setEmailStep("edit"); setOtp(""); setEmailMessage("");
    } catch (err) { setError(err.response?.data?.message || "Unable to verify email"); }
    finally { setEmailBusy(false); }
  };
  
const editableFields = [
  "fullName",
  "phone",
  "address",
  "city",
  "state",
  "pincode",
  "organizationWebsite",
  "organizationDescription"
];

const startEdit = () => {
  setDraft({
    ...Object.fromEntries(
      editableFields.map((key) => [
        key,
        user?.[key] ?? ""
      ])
    ),
    email: user?.email || ""
  });

  setEmailStep("edit");
  setOtp("");
  setEmailMessage("");
  setError("");
  setEditing(true);
};

const saveProfile = async (event) => {
  event.preventDefault();
  setSaving(true);
  setError("");

  try {
    const updatedFields = Object.fromEntries(
      editableFields.map((key) => [
        key,
        draft[key] ?? ""
      ])
    );

    const { data } = await API.patch(
      "/auth/profile",
      updatedFields
    );

    syncUser(data.user);
    setEditing(false);
    setEmailStep("edit");
    setOtp("");
    setEmailMessage("");
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Unable to save profile"
    );
  } finally {
    setSaving(false);
  }
};

  const photoChanged = event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 250000) { setError("Choose a PNG, JPEG or WebP photo under 250 KB"); return; }
    const reader = new FileReader();
    reader.onload = async () => {
      try { const { data } = await API.patch("/auth/profile", { profilePhoto: reader.result }); syncUser(data.user); setError(""); }
      catch (err) { setError(err.response?.data?.message || "Photo upload failed"); }
    };
    reader.readAsDataURL(file);
  };
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        setError("");
        const profile = await API.get("/auth/profile", { signal: controller.signal });
        const account = profile.data.user;
        syncUser(account);
        const endpoint = account.role === "Donor" ? "/donations/my" : "/donations/accepted";
        const result = await API.get(endpoint, { signal: controller.signal });
        setDonations(result.data.donations || []);
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err.response?.status === 401) {
          sessionStorage.removeItem("careconnect_token");
          sessionStorage.removeItem("careconnect_user");
          navigate("/login", { replace: true });
        } else setError("Unable to load profile or donation statistics. Please try again.");
      }
    };
    load();
    return () => controller.abort();
  }, [token, navigate, retry]);
  if (!token) return <Navigate to="/login" replace />;
  const logout = () => {
    sessionStorage.removeItem("careconnect_token");
    sessionStorage.removeItem("careconnect_user");
    navigate("/login", { replace: true });
  };
  const stats = [
    ["Total Donations", donations.length],
    ["Completed", donations.filter(d => d.status === "Completed").length],
    ["Active", donations.filter(d => ["Available", "Reserved"].includes(d.status)).length],
    ["Cancelled", donations.filter(d => d.status === "Cancelled").length]
  ];
  const fields = user ? [
    ["Full Name", user.fullName], ["Email", user.email], ["Phone", user.phone],
    ["Role", user.role], ["Email Verified", user.emailVerified ? "Yes" : "No"],
    ["Donor Type", user.donorCategory], ["Receiver Category", user.receiverCategory],
    ["Organization", user.organizationName], ["Organization Type", user.organizationType],
    ["Organization Website", user.organizationWebsite], ["About Organization", user.organizationDescription], ["Registration Number", user.registrationNumber],
    ["Address", user.address], ["City", user.city], ["State", user.state],
    ["PIN Code", user.pincode]
  ].filter(([, value]) => value !== undefined && value !== null && value !== "") : [];
  return (
    <div className="dashboard-page cc-dashboard-layout">
      <DashboardSidebar role={user?.role || JSON.parse(sessionStorage.getItem("careconnect_user") || "{}").role} active="profile" />
      <main className="dashboard-main cc-dashboard-content">
        <section className="dashboard-welcome"><h1>My Profile</h1><p>Account details and donation activity</p></section>
        {error && <div className="dashboard-error" role="alert">{error} <button onClick={() => setRetry(n => n + 1)}>Retry</button></div>}
        {!user ? <p>Loading profile...</p> : <>
          <div className="dashboard-stats">{stats.map(([label, value]) => <div className="stat-card" key={label}><h3>{label}</h3><p>{value}</p></div>)}</div>
          <section className="cc-profile-card"><h2>Personal Information</h2>
            <ProfileAvatar name={user.fullName || user.organizationName} photo={user.profilePhoto} />
            <label style={{ display: "block", margin: "1rem 0" }}>Profile photo (PNG/JPEG/WebP, max 250 KB) <input type="file" accept="image/png,image/jpeg,image/webp" onChange={photoChanged} /></label>
            {!editing ? <button type="button" onClick={startEdit}>Edit Profile</button> :
              <form onSubmit={saveProfile} className="dashboard-donation-form">
                <div className="cc-profile-fields">{editableFields.filter(key => !key.startsWith("organization") || user.organizationName).map(key =>
                  <label key={key}>{key.replace(/([A-Z])/g, " $1")}<input type="text" value={draft[key] || ""} maxLength={key === "organizationDescription" ? 1000 : 250} onChange={e => setDraft(d => ({ ...d, [key]: e.target.value }))} /></label>)}</div>
                <label>Email
                  <input type="email" value={draft.email || ""} disabled={emailStep === "otp"} onChange={e => { setDraft(d => ({ ...d, email: e.target.value })); setEmailMessage(""); }} />
                </label>
                {draft.email?.trim().toLowerCase() !== user.email?.toLowerCase() && (emailStep === "edit" ?
                  <button type="button" disabled={emailBusy || !draft.email?.trim()} onClick={sendEmailVerification}>{emailBusy ? "Sending..." : "Verify Email"}</button> :
                  <div><p>Enter the 6-digit OTP sent to {draft.email}. It expires in 5 minutes.</p>
                    <input type="text" inputMode="numeric" maxLength={6} pattern="[0-9]{6}" placeholder="6-digit OTP" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ""))} />
                    <button type="button" disabled={emailBusy || otp.length !== 6} onClick={verifyNewEmail}>{emailBusy ? "Verifying..." : "Confirm OTP"}</button>
                    <button type="button" onClick={() => { setEmailStep("edit"); setOtp(""); }}>Change Email</button>
                  </div>)}
                {emailMessage && <p role="status">{emailMessage}</p>}
                <button type="submit" disabled={saving || emailStep === "otp" || draft.email?.trim().toLowerCase() !== user.email?.toLowerCase()}>{saving ? "Saving..." : "Save Changes"}</button>
                <button type="button" onClick={() => { setEditing(false); setEmailStep("edit"); }}>Cancel</button>
              </form>}<div className="cc-profile-fields">{fields.map(([label, value]) => <div key={label}><strong>{label}</strong><span>{value}</span></div>)}</div></section>
        </>}
        <button className="dashboard-logout cc-profile-logout" onClick={logout}><LogOut size={18} /> Logout</button>
      </main>
    </div>
  );
}
