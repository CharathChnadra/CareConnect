
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  HeartHandshake, Search, ClipboardList, PackageCheck,
  UserRound, LogOut, RefreshCw, MapPin
} from "lucide-react";
import API from "../services/api";
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";
import Toast from "../components/Toast";
import "../styles/Dashboard.css";


const errorMessage = err =>
  err.response?.data?.message || "Unable to connect. Please try again.";

function DonationCard({ donation, isRequest, busy, onAction, onView }) {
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

      <button onClick={() => onView(_id)}>View Details</button>

      {action && (
        <button disabled={busy} onClick={() => onAction(_id, action)}>
          {busy ? "Processing..." : action === "accept" ? "Accept Donation" : "Cancel Request"}
        </button>
      )}
    </article>
  );
}

export default function ReceiverDashboard() {
  const navigate = useNavigate();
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
  const [section, setSection] = useState("browse");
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
  }, []);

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
      : "Cancel this request?")) return;

    setBusyId(id);
    try {
      await API.patch(`/donations/${id}/${action}`);
      await loadDonations();
      setNotice({
        message: action === "accept"
          ? "Donation accepted successfully!"
          : "Request cancelled successfully.",
        type: "success"
      });
      if (action === "accept") setSection("requests");
    } catch (err) {
      setNotice({ message: errorMessage(err), type: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const logout = () => {
    sessionStorage.removeItem("careconnect_token");
    sessionStorage.removeItem("careconnect_user");
    navigate("/login", { replace: true });
  };

  const stats = [
    { label: "Available", count: available.length, Icon: Search },
    { label: "My Requests", count: requests.length, Icon: ClipboardList },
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
        <button className="dashboard-logout" onClick={logout}>
          <LogOut size={18} /> Logout
        </button>
      </header>

      <main className="dashboard-main">
        <section className="dashboard-welcome">
          <h1>Welcome, {user.fullName || "Receiver"}!</h1>
          <p>Explore available donations and manage your requests.</p>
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

        <h2 className="dashboard-section-title">Quick Actions</h2>
        <section className="dashboard-actions">
          {[
            { title: "Browse Donations", Icon: Search, action: () => setSection("browse") },
            { title: "My Requests", Icon: ClipboardList, action: () => setSection("requests") },
            { title: "My Profile", Icon: UserRound, action: () => navigate("/profile") }
          ].map(({ title, Icon, action }) => (
            <div className="action-card" key={title}>
              <Icon size={32} />
              <h3>{title}</h3>
              <p>{title === "My Profile" ? "View account information." : "Explore and manage donations."}</p>
              <button onClick={action}>{title}</button>
            </div>
          ))}
        </section>

        <section className="donation-list-section">
          <div className="dashboard-list-heading">
            <h2 className="dashboard-section-title">
              {section === "browse" ? "Available Donations" : "My Donation Requests"}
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
                type="search"
                placeholder="Search donations..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <select className="dashboard-filter-select" value={category}
              onChange={e => setCategory(e.target.value)}>
              {categories.map(c => (
                <option key={c} value={c}>{c === "All" ? "All Categories" : c}</option>
              ))}
            </select>

            {section === "requests" && (
              <select className="dashboard-filter-select" value={statusFilter}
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
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
