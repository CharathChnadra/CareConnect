
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  HeartHandshake, Search, ClipboardList, PackageCheck,
  RefreshCw, MapPin, UserRound
} from "lucide-react";
import API from "../services/api";
import DashboardSidebar from "../components/DashboardSidebar";
import RequestBoard from "../components/RequestBoard";
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";
import Toast from "../components/Toast";
import "../styles/Dashboard.css";
import { getGreeting } from "../utils/greetings";


const errorMessage = err =>
  err.response?.data?.message || "Unable to connect. Please try again.";

function DonationCard({ donation, isRequest, busy, onAction, onView, onProfile }) {
  const { _id, title, description, category, donationType, status, location } = donation;
  const action = !isRequest && status === "Available"
    ? "accept"
    : isRequest && status === "Reserved" ? "cancel" : null;

  return (
    <article className="action-card donation-card">
      <PackageCheck size={28} />
      <h3>{title}</h3>
      <p>{description}</p>
      <p><strong>Category:</strong> {category}</p>
      <p><strong>Type:</strong> {donationType}</p>
      {donation.itemExpiresAt && <p className="donation-expiry"><strong>Item expires:</strong> {new Date(donation.itemExpiresAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>}

      {donationType === "Goods" && (
        <p><strong>Quantity:</strong> {donation.quantity} {donation.unit || ""}</p>
      )}
      {donationType === "Money" && (
        <p><strong>Amount:</strong> ₹{Number(donation.amount || 0).toLocaleString("en-IN")}</p>
      )}
      {location?.city && (
        <p className="donation-card-meta">
          <MapPin size={16} />
          {[location.city, location.district, location.state].filter(Boolean).join(", ")}
        </p>
      )}

      <span className={`donation-status ${status?.toLowerCase() || ""}`}>
        {status || "Unknown"}
      </span>

      <div className="donation-card-actions receiver-card-actions">
        <button type="button" onClick={() => onView(_id)}>View Details</button>
        {donation.donor && <button type="button" title="View donor profile" aria-label="View donor profile" onClick={() => onProfile(typeof donation.donor === "object" ? donation.donor._id : donation.donor)}><UserRound size={18} /> Donor Profile</button>}
        {action && (
          <button type="button" disabled={busy} onClick={() => onAction(_id, action)}>
            {busy ? "Processing..." : action === "accept" ? "Accept Donation" : "Cancel Reservation"}
          </button>
        )}
      </div>
    </article>
  );
}

export default function ReceiverDashboard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedView = searchParams.get("view");
  const activeView = ["browse", "requests"].includes(requestedView)
    ? requestedView
    : "home";
  const section = activeView === "requests" ? "requests" : "browse";

  const selectView = (view) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (view === "home") next.delete("view");
      else next.set("view", view);
      return next;
    });
    setSearch("");
    setCategory("All");
    setStatusFilter("All");
  };
  const [user] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("careconnect_user") || "{}");
    } catch {
      return {};
    }
  });

  const [available, setAvailable] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState({ message: "", type: "success" });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  useEffect(() => {
    let active = true;

    Promise.all([
      API.get("/donations"),
      API.get("/donations/accepted")
    ])
      .then(([a, r]) => {
        if (!active) return;
        setAvailable(a.data.donations || []);
        setRequests(r.data.donations || []);
      })
      .catch(err => {
        if (active) setNotice({ message: errorMessage(err), type: "error" });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [activeView]);

  const loadDonations = async () => {
    const [a, r] = await Promise.all([
      API.get("/donations"),
      API.get("/donations/accepted")
    ]);
    setAvailable(a.data.donations || []);
    setRequests(r.data.donations || []);
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await loadDonations();
    } catch (err) {
      setNotice({ message: errorMessage(err), type: "error" });
    } finally {
      setRefreshing(false);
    }
  };

  const handleAction = async (id, action) => {
    if (!window.confirm(action === "accept"
      ? "Accept this donation?"
      : "Cancel this donation reservation?")) return;

    setBusyId(id);
    try {
      await API.patch(`/donations/${id}/${action}`);
      await loadDonations();
      setNotice({
        message: action === "accept"
          ? "Donation accepted successfully!"
          : "Donation reservation cancelled successfully.",
        type: "success"
      });
      if (action === "accept") selectView("requests");
    } catch (err) {
      setNotice({ message: errorMessage(err), type: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const stats = [
    { label: "Available", count: available.length, Icon: Search },
    { label: "Accepted Donations", count: requests.length, Icon: ClipboardList },
    { label: "Reserved", count: requests.filter(d => d.status === "Reserved").length, Icon: HeartHandshake },
    { label: "Received", count: requests.filter(d => d.status === "Completed").length, Icon: PackageCheck }
  ];

  const categories = useMemo(() => [
    "All",
    ...new Set([...available, ...requests].map(d => d.category).filter(Boolean))
  ], [available, requests]);

  const filtered = useMemo(() => {
    const source = section === "browse" ? available : requests;
    return source.filter(d => {
      const text = [d.title, d.description, d.category, d.donationType]
        .join(" ").toLowerCase();

      return text.includes(search.trim().toLowerCase()) &&
        (category === "All" || d.category === category) &&
        (section === "browse" || statusFilter === "All" || d.status === statusFilter);
    });
  }, [available, requests, section, search, category, statusFilter]);

  return (
    <div className="dashboard-page cc-dashboard-layout">
      <Toast
        message={notice.message}
        type={notice.type}
        onClose={() => setNotice({ message: "", type: "success" })}
      />

      <DashboardSidebar role="Receiver" active={activeView} onSelect={selectView} />

      <main className="dashboard-main cc-dashboard-content">
        {activeView === "home" && <><section className="dashboard-welcome">
          <h1>{getGreeting()}, {user?.organizationName || user?.fullName || "Receiver"}!</h1>
          <p>Explore donations from donors, post your needs and track your requests.</p>
        </section>

        <section className="dashboard-stats">
          {stats.map(({ label, count, Icon }) => (
            <div className="stat-card" key={label}>
              <Icon size={28} />
              <h3>{label}</h3>
              <p>{count}</p>
            </div>
          ))}
        </section>

        </>}

        {activeView === "requests" && <RequestBoard role="Receiver" />}

        <section className="donation-list-section">
          <div className="dashboard-list-heading">
            <h2 className="dashboard-section-title">
              {section === "browse" ? "Available Donations" : "Donations You Accepted"}
            </h2>
            <button className="dashboard-refresh" onClick={refresh} disabled={refreshing}>
              <RefreshCw size={16} /> {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="dashboard-filters">
            <div className="dashboard-search-wrapper">
              <Search size={18} />
              <input
                className="dashboard-search"
                aria-label="Search donations"
                type="search"
                placeholder="Search donations..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <select aria-label="Donation category" className="dashboard-filter-select" value={category}
              onChange={e => setCategory(e.target.value)}>
              {categories.map(c => (
                <option key={c} value={c}>{c === "All" ? "All Categories" : c}</option>
              ))}
            </select>

            {section === "requests" && (
              <select aria-label="Accepted donation status" className="dashboard-filter-select" value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}>
                {["All", "Reserved", "Completed", "Cancelled"].map(s => (
                  <option key={s} value={s}>{s === "All" ? "All Statuses" : s}</option>
                ))}
              </select>
            )}
          </div>

          {loading ? (
            <LoadingSkeleton count={3} />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No donations found"
              message="Try changing your filters or refreshing the list."
              action="Refresh"
              onAction={refresh}
            />
          ) : (
            <div className="dashboard-actions">
              {filtered.map(d => (
                <DonationCard
                  key={d._id}
                  donation={d}
                  isRequest={section === "requests"}
                  busy={busyId === d._id}
                  onAction={handleAction}
                  onView={id => navigate(`/donations/${id}`)}
                  onProfile={id => navigate(`/users/${id}/profile`)}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
