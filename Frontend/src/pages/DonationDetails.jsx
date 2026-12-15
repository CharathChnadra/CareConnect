
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, MapPin, Package, HeartHandshake } from "lucide-react";
import API from "../services/api";
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";
import Toast from "../components/Toast";
import ContactDetails from "../components/ContactDetails";
import "../styles/Dashboard.css";

const getError = (err, fallback) =>
  err.response?.data?.message || fallback;

export default function DonationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [donation, setDonation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState({
    message: "",
    type: "success"
  });

  const [user] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("careconnect_user") || "{}");
    } catch {
      return {};
    }
  });

  useEffect(() => {
    let active = true;

    API.get(`/donations/${id}`)
      .then(res => {
        if (active) setDonation(res.data.donation);
      })
      .catch(err => {
        if (active) {
          setError(getError(err, "Unable to load donation details."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [id]);

  const handleAction = async action => {
    const labels = {
      accept: "accept this donation",
      cancel: "cancel this donation or reservation",
      complete: "mark this donation as completed"
    };

    if (!window.confirm(`Are you sure you want to ${labels[action]}?`)) {
      return;
    }

    setBusy(true);
    setNotice({ message: "", type: "success" });

    try {
      await API.patch(`/donations/${id}/${action}`);

      setNotice({
        message: `Donation ${action === "accept" ? "accepted" :
          action === "cancel" ? "cancelled" : "completed"} successfully!`,
        type: "success"
      });

      try {
        const res = await API.get(`/donations/${id}`);
        setDonation(res.data.donation);
      } catch {
        setNotice({
          message: "Action succeeded, but details could not be refreshed.",
          type: "error"
        });
      }
    } catch (err) {
      setNotice({
        message: getError(err, `Unable to ${action} donation.`),
        type: "error"
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-page">
        <main className="dashboard-main">
          <LoadingSkeleton count={1} />
        </main>
      </div>
    );
  }

  if (error || !donation) {
    return (
      <div className="dashboard-page">
        <main className="dashboard-main">
          <EmptyState
            title={error ? "Unable to load donation" : "Donation not found"}
            message={error || "This donation is unavailable."}
            action="Back"
            onAction={() => navigate(-1)}
          />
        </main>
      </div>
    );
  }

  const userId = String(user._id || user.id || "");
  const donorId = String(donation.donor?._id || donation.donor || "");
  const receiverId = String(
    donation.acceptedBy?._id || donation.acceptedBy || ""
  );

  const isOwner = Boolean(userId && donorId === userId);
  const isReceiver = user.role === "Receiver";
  const isAcceptedReceiver = Boolean(userId && receiverId === userId);
  const location = donation.location || {};

  const canAccept =
    isReceiver && !isOwner && donation.status === "Available";

  const canCancel =
    (isOwner && donation.status === "Available") ||
    (isAcceptedReceiver && donation.status === "Reserved");

  const canComplete = isOwner && donation.status === "Reserved";

  return (
    <div className="dashboard-page">
      <Toast
        message={notice.message}
        type={notice.type}
        onClose={() => setNotice({ message: "", type: "success" })}
      />

      <header className="dashboard-header">
        <div className="dashboard-brand">
          <HeartHandshake size={30} />
          <h2>CareConnect</h2>
        </div>

        <button className="dashboard-logout" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} /> Back
        </button>
      </header>

      <main className="dashboard-main">
        <section className="dashboard-welcome">
          <h1>{donation.title}</h1>
          <p>{donation.category}</p>
        </section>

        <section className="action-card" style={{ marginBottom: 24 }}>
          <Package size={30} />
          <h3>Donation Information</h3>

          <p><strong>Description:</strong> {donation.description}</p>
          <p><strong>Type:</strong> {donation.donationType}</p>
          <p><strong>Category:</strong> {donation.category}</p>
          <p><strong>Status:</strong> {donation.status}</p>

          {donation.donationType === "Goods" && (
            <>
              <p><strong>Quantity:</strong> {donation.quantity} {donation.unit || ""}</p>
              <p><strong>Condition:</strong> {donation.condition || "Not specified"}</p>
            </>
          )}

          {donation.donationType === "Money" && (
            <p>
              <strong>Amount:</strong> ₹
              {Number(donation.amount || 0).toLocaleString("en-IN")}
            </p>
          )}

          {donation.donationType === "Service" && (
            <>
              <p>
                <strong>Mode:</strong> {donation.serviceDetails?.mode || "Not specified"}
              </p>
              {donation.serviceDetails?.durationHours != null && (
                <p>
                  <strong>Duration:</strong> {donation.serviceDetails.durationHours} hours
                </p>
              )}
            </>
          )}
        </section>

        {Object.values(location).some(Boolean) && (
          <section className="action-card" style={{ marginBottom: 24 }}>
            <MapPin size={30} />
            <h3>Donation Location</h3>

            <p><strong>State:</strong> {location.state || "N/A"}</p>
            <p><strong>District:</strong> {location.district || "N/A"}</p>
            <p><strong>City:</strong> {location.city || "N/A"}</p>
            <p><strong>Locality:</strong> {location.locality || "N/A"}</p>

            {(isOwner || isAcceptedReceiver) && (
              <>
                <p><strong>Address:</strong> {location.address || "N/A"}</p>
                <p><strong>PIN Code:</strong> {location.pincode || "N/A"}</p>
              </>
            )}

            {donation.fulfillmentMethod && (
              <p>
                <strong>Fulfillment:</strong> {donation.fulfillmentMethod}
              </p>
            )}
          </section>
        )}

        <ContactDetails title="Donor Contact" contact={donation.donorContact} />
        {donation.receiverContact && <ContactDetails title="Receiver Contact" contact={donation.receiverContact} />}

        <section className="action-card">
          <h3>Donation Actions</h3>

          {canAccept && (
            <button disabled={busy} onClick={() => handleAction("accept")}>
              {busy ? "Processing..." : "Accept Donation"}
            </button>
          )}

          {canCancel && (
            <button disabled={busy} onClick={() => handleAction("cancel")}>
              {busy ? "Processing..." :
                isOwner ? "Cancel Donation" : "Cancel Reservation"}
            </button>
          )}

          {canComplete && (
            <button disabled={busy} onClick={() => handleAction("complete")}>
              {busy ? "Processing..." : "Mark Completed"}
            </button>
          )}

          {!canAccept && !canCancel && !canComplete && (
            <p>No actions available for this donation.</p>
          )}
        </section>
      </main>
    </div>
  );
}
