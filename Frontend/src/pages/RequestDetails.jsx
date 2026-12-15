import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ClipboardList, HeartHandshake, MapPin } from "lucide-react";
import API from "../services/api";
import ContactDetails from "../components/ContactDetails";
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";
import Toast from "../components/Toast";
import "../styles/Dashboard.css";

const messageOf = error => error.response?.data?.message || error.message || "Please try again.";
const idOf = person => String(person?._id || person || "");
const dateOf = value => new Date(value).toLocaleString("en-IN");

export default function RequestDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [result, setResult] = useState({ id: null, request: null, error: "" });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ message: "", type: "success" });
  const [user] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem("careconnect_user") || "{}"); }
    catch { return {}; }
  });
  const dashboard = user.role === "Donor" ? "/donor/dashboard" : "/receiver/dashboard?view=requests";
  const back = () => navigate(dashboard);

  useEffect(() => {
    let active = true;
    API.get(`/requests/${id}`)
      .then(({ data }) => { if (active) setResult({ id, request: data.request, error: "" }); })
      .catch(error => { if (active) setResult({ id, request: null, error: messageOf(error) }); });
    return () => { active = false; };
  }, [id]);

  const action = async verb => {
    if (busy) return;
    const question = verb === "accept" ? "Accept this request and offer to fulfil it?"
      : verb === "complete" ? "Confirm this request has been fulfilled?" : "Cancel this request?";
    if (!window.confirm(question)) return;
    setBusy(true);
    try {
      const { data } = await API.patch(`/requests/${id}/${verb}`);
      setNotice({ message: data.message, type: "success" });
      // Fetch the detail response again because list/action responses omit phone numbers.
      try {
        const response = await API.get(`/requests/${id}`);
        setResult({ id, request: response.data.request, error: "" });
      } catch {
        setResult({ id, request: data.request, error: "" });
        setNotice({ message: "Your change was saved. Reload to refresh contact details.", type: "error" });
      }
    } catch (error) {
      setNotice({ message: messageOf(error), type: "error" });
      try {
        const { data } = await API.get(`/requests/${id}`);
        setResult({ id, request: data.request, error: "" });
      } catch (refreshError) {
        setResult({ id, request: null, error: messageOf(refreshError) });
      }
    } finally { setBusy(false); }
  };

  const loading = result.id !== id;
  const request = result.request;
  const userId = String(user._id || user.id || "");
  const owner = Boolean(userId && userId === idOf(request?.receiver));
  const acceptingDonor = Boolean(userId && userId === idOf(request?.acceptedBy));
  const canAccept = user.role === "Donor" && request?.status === "Pending";
  const canCancel = owner && ["Pending", "Accepted"].includes(request?.status);
  const canComplete = acceptingDonor && request?.status === "Accepted";

  return (
    <div className="dashboard-page">
      <Toast message={notice.message} type={notice.type} onClose={() => setNotice({ message: "", type: "success" })} />
      <header className="dashboard-header">
        <div className="dashboard-brand"><HeartHandshake size={30} /><h2>CareConnect</h2></div>
        <button type="button" className="dashboard-refresh" onClick={back}><ArrowLeft size={18} />Back to Dashboard</button>
      </header>
      <main className="dashboard-main">
        {loading ? <LoadingSkeleton count={1} /> : result.error || !request ? (
          <EmptyState title="Unable to load request" message={result.error || "Request not found."} action="Back to Dashboard" onAction={back} />
        ) : <>
          <section className="dashboard-welcome"><h1>{request.title}</h1><p>{request.category} · {request.status}</p></section>
          <section className="action-card" style={{ marginBottom: 24 }}>
            <ClipboardList size={30} /><h3>Request Information</h3>
            <p><strong>Description / Reason:</strong> {request.description}</p>
            <p><strong>Category:</strong> {request.category}</p>
            <p><strong>Type:</strong> {request.donationType}</p>
            <p><strong>Status:</strong> {request.status}</p>
            {request.donationType === "Goods" && <p><strong>Quantity:</strong> {request.quantity} {request.unit}</p>}
            {request.donationType === "Money" && <p><strong>Amount Needed:</strong> ₹{Number(request.amount).toLocaleString("en-IN")}</p>}
            {request.donationType === "Service" && <p><strong>Service Mode:</strong> {request.serviceMode}</p>}
            {request.createdAt && <p><strong>Posted:</strong> {dateOf(request.createdAt)}</p>}
            {request.acceptedAt && <p><strong>Accepted:</strong> {dateOf(request.acceptedAt)}</p>}
            {request.completedAt && <p><strong>Completed:</strong> {dateOf(request.completedAt)}</p>}
          </section>
          {request.location?.city && <section className="action-card" style={{ marginBottom: 24 }}>
            <MapPin size={28} /><h3>Request Location</h3>
            <p><strong>City:</strong> {request.location.city}</p>
            <p><strong>State:</strong> {request.location.state}</p>
            <p><strong>PIN Code:</strong> {request.location.pincode}</p>
          </section>}
          <ContactDetails title="Receiver Contact" contact={typeof request.receiver === "object" ? request.receiver : null} />
          {request.acceptedBy && <ContactDetails title="Accepting Donor Contact" contact={typeof request.acceptedBy === "object" ? request.acceptedBy : null} />}
          <section className="action-card">
            <h3>Request Actions</h3>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {canAccept && <button type="button" disabled={busy} onClick={() => action("accept")}>{busy ? "Processing..." : "Accept Request"}</button>}
              {canCancel && <button type="button" disabled={busy} onClick={() => action("cancel")}>{busy ? "Processing..." : "Cancel Request"}</button>}
              {canComplete && <button type="button" disabled={busy} onClick={() => action("complete")}>{busy ? "Processing..." : "Mark Completed"}</button>}
            </div>
            {!canAccept && !canCancel && !canComplete && <p>No actions available for this request.</p>}
          </section>
        </>}
      </main>
    </div>
  );
}
