import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList, RefreshCw, UserRound } from "lucide-react";
import API from "../services/api";
import LoadingSkeleton from "./LoadingSkeleton";
import { CATEGORIES, fieldsForCategory } from "../config/donationCategories";
import "../styles/RequestBoard.css";

const initialForm = () => ({
  title: "", description: "", category: "Education",
  quantity: 1, unit: "Items", amount: "", serviceMode: "In Person",
  city: "", state: "", pincode: ""
});
const messageOf = error => error.response?.data?.message || error.message || "Please try again.";
const personName = person => person?.organizationName || person?.fullName || "Registered user";

export default function RequestBoard({ role }) {
  const navigate = useNavigate();
  const receiver = role === "Receiver";
  const endpoint = receiver ? "/requests/mine" : "/requests";
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState({ message: "", error: false });
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(initialForm);
  const categoryFields = fieldsForCategory(form.category);
  const donationType = categoryFields.kind;
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    API.get(endpoint)
      .then(({ data }) => { if (active) setRequests(data.requests || []); })
      .catch(error => { if (active) setLoadError(messageOf(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [endpoint]);

  const reload = async () => {
    const { data } = await API.get(endpoint);
    setRequests(data.requests || []);
    setLoadError("");
  };
  const refresh = async () => {
    setRefreshing(true);
    try { await reload(); }
    catch (error) { setLoadError(messageOf(error)); }
    finally { setRefreshing(false); }
  };

  const action = async (id, verb) => {
    if (busyId) return;
    const question = verb === "accept" ? "Accept this request and offer to fulfil it?"
      : verb === "complete" ? "Confirm this request has been fulfilled?" : "Cancel this request?";
    if (!window.confirm(question)) return;
    setBusyId(id);
    setNotice({ message: "", error: false });
    try {
      const { data } = await API.patch(`/requests/${id}/${verb}`);
      setRequests(current => current.map(item => item._id === id ? data.request : item));
      setNotice({ message: data.message, error: false });
      try { await reload(); }
      catch { setLoadError("Your change was saved. Refresh to update the remaining requests."); }
    } catch (error) {
      setNotice({ message: messageOf(error), error: true });
      // Another donor may have accepted, or the receiver may have cancelled.
      try { await reload(); }
      catch { setLoadError("Unable to refresh requests. Please try Refresh."); }
    } finally { setBusyId(null); }
  };

  const physical = donationType === "Goods" ||
    (donationType === "Service" && form.serviceMode !== "Online");
  const change = event => {
    const { name, value } = event.target;
    setForm(current => name === "category" ? {
      ...current, category: value, quantity: 1,
      unit: fieldsForCategory(value).unit || "", amount: "", serviceMode: "In Person"
    } : { ...current, [name]: value });
  };
  const submit = async event => {
    event.preventDefault();
    if (saving) return;
    setNotice({ message: "", error: false });
    if (!form.title.trim() || !form.description.trim()) {
      return setNotice({ message: "Enter the request title and description.", error: true });
    }
    if (physical && (!form.city.trim() || !form.state.trim() || !/^[1-9][0-9]{5}$/.test(form.pincode))) {
      return setNotice({ message: "Enter a city, state and valid 6-digit PIN code.", error: true });
    }
    if (donationType === "Goods" && (!Number.isInteger(+form.quantity) || +form.quantity < 1)) {
      return setNotice({ message: "Enter a positive whole-number quantity.", error: true });
    }
    if (donationType === "Money" && (!Number.isFinite(+form.amount) || +form.amount < 0.01)) {
      return setNotice({ message: "Enter an amount of at least ₹0.01.", error: true });
    }
    const payload = {
      title: form.title.trim(), description: form.description.trim(),
      category: form.category,
      ...(donationType === "Goods" ? { quantity: +form.quantity, unit: form.unit.trim() } : {}),
      ...(donationType === "Money" ? { amount: +form.amount } : {}),
      ...(donationType === "Service" ? { serviceMode: form.serviceMode } : {}),
      ...(physical ? { location: { city: form.city.trim(), state: form.state.trim(), pincode: form.pincode } } : {})
    };
    setSaving(true);
    try {
      const { data } = await API.post("/requests", payload);
      setRequests(current => [data.request, ...current]);
      setFilter("All");
      setSearch("");
      setShowForm(false);
      setForm(initialForm());
      setNotice({ message: data.message, error: false });
    } catch (error) { setNotice({ message: messageOf(error), error: true }); }
    finally { setSaving(false); }
  };

  const filtered = useMemo(() => requests.filter(item =>
    (filter === "All" || item.status === filter) &&
    [item.title, item.description, item.category, personName(item.receiver)].join(" ")
      .toLowerCase().includes(search.trim().toLowerCase())
  ), [requests, filter, search]);

  return (
    <section className="donation-list-section request-board" aria-label={receiver ? "My donation requests" : "Receiver requests"}>
      <div className="dashboard-list-heading">
        <div>
          <h2 className="dashboard-section-title">{receiver ? "My Donation Requests" : "Requests from Receivers"}</h2>
          <p>{receiver ? "Your posted requests and their history." : "Help a receiver by accepting a pending request. Accepted requests stay here for you."}</p>
          <p>{requests.filter(item => item.status === "Pending").length} pending · {requests.filter(item => item.status === "Accepted").length} accepted · {requests.filter(item => item.status === "Completed").length} completed</p>
        </div>
        <button type="button" className="dashboard-refresh" onClick={refresh} disabled={loading || refreshing}>
          <RefreshCw size={16} />{refreshing ? "Refreshing..." : "Refresh Requests"}
        </button>
      </div>
      {notice.message && <p className={notice.error ? "dashboard-error" : "dashboard-success"} role={notice.error ? "alert" : "status"}>{notice.message}</p>}
      {loadError && <p className="dashboard-error" role="alert">{loadError}</p>}
      <div className="dashboard-filters">
        <input className="dashboard-search" type="search" aria-label="Search requests" placeholder="Search requests..." value={search} onChange={event => setSearch(event.target.value)} />
        <select className="dashboard-filter-select" aria-label="Request status" value={filter} onChange={event => setFilter(event.target.value)}>
          {["All", "Pending", "Accepted", "Completed", "Cancelled"].map(value => <option key={value} value={value}>{value === "All" ? "All Statuses" : value}</option>)}
        </select>
      </div>
      {loading ? <LoadingSkeleton count={3} /> : filtered.length ? (
        <div className="dashboard-actions">
          {filtered.map(item => (
            <article className="action-card donation-card" key={item._id}>
              <ClipboardList size={28} />
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              {!receiver && <p><strong>Requested by:</strong> {personName(item.receiver)}</p>}
              <p><strong>Category:</strong> {item.category}</p>
              <p><strong>Type:</strong> {item.donationType}</p>
              {item.donationType === "Goods" && <p><strong>Needed:</strong> {item.quantity} {item.unit}</p>}
              {item.donationType === "Money" && <p><strong>Requested amount:</strong> ₹{Number(item.amount).toLocaleString("en-IN")}</p>}
              {item.donationType === "Service" && <p><strong>Service mode:</strong> {item.serviceMode}</p>}
              {item.location?.city && <p><strong>Location:</strong> {[item.location.city, item.location.state, item.location.pincode].filter(Boolean).join(", ")}</p>}
              <span className={`donation-status ${item.status.toLowerCase()}`}>{item.status}</span>
              {item.acceptedBy && <p><strong>{item.status === "Cancelled" ? "Previously accepted by:" : "Accepted by:"}</strong> {personName(item.acceptedBy)}</p>}
              {item.createdAt && <p>Posted: {new Date(item.createdAt).toLocaleDateString("en-IN")}</p>}
              <div className="request-card-actions">
                <button type="button" onClick={() => navigate(`/requests/${item._id}`)}>View Details</button>
                 {item.receiver?._id && <button type="button" title="View receiver profile" onClick={() => navigate(`/users/${item.receiver._id}/profile`)}><UserRound size={18} /> Receiver Profile</button>}
                {!receiver && item.status === "Pending" && <button type="button" disabled={!!busyId} onClick={() => action(item._id, "accept")}>{busyId === item._id ? "Accepting..." : "Accept Request"}</button>}
                {!receiver && item.status === "Accepted" && <button type="button" disabled={!!busyId} onClick={() => action(item._id, "complete")}>{busyId === item._id ? "Saving..." : "Mark Completed"}</button>}
                {receiver && ["Pending", "Accepted"].includes(item.status) && <button type="button" disabled={!!busyId} onClick={() => action(item._id, "cancel")}>{busyId === item._id ? "Cancelling..." : "Cancel Request"}</button>}
              </div>
            </article>
          ))}
        </div>
      ) : !loadError && <div className="dashboard-empty-state">{receiver ? "No requests found. Create a request below to tell donors what you need." : "No matching receiver requests. Try Refresh or change the filters."}</div>}

      {receiver && <div className="request-create-area">
        <button type="button" className="donation-submit" disabled={saving} aria-expanded={showForm} aria-controls="create-request-form" onClick={() => setShowForm(value => !value)}>{showForm ? "Close Request Form" : "Create a Request"}</button>
        {showForm && <section id="create-request-form" className="dashboard-donation-form">
          <h3>Create a Request</h3>
          <p className="donation-form-hint">Describe what you need. This request will be visible to registered donors.</p>
          <form className="donation-form" onSubmit={submit}>
            <fieldset className="request-fields" disabled={saving}>
              <div className="donation-form-grid">
                <label className="field-full">Request Title *<input name="title" value={form.title} onChange={change} maxLength={120} required /></label>
                <label className="field-full">Details / Reason *<textarea name="description" rows={4} value={form.description} onChange={change} maxLength={2000} required /></label>
                <label>Category *<select name="category" value={form.category} onChange={change}>{CATEGORIES.map(value => <option key={value}>{value}</option>)}</select></label>
                <p className="donation-form-hint field-full">{categoryFields.hint}</p>
                {donationType === "Goods" && <>
                  <label>{categoryFields.quantityLabel} *<input name="quantity" type="number" min="1" step="1" value={form.quantity} onChange={change} required /></label>
                  <label>Unit<input name="unit" value={form.unit} onChange={change} maxLength={40} /></label>
                </>}
                {donationType === "Money" && <label>Amount Needed (INR) *<input name="amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={change} required /></label>}
                {donationType === "Service" && <label>Service Mode *<select name="serviceMode" value={form.serviceMode} onChange={change}>{["Online", "In Person", "Hybrid"].map(value => <option key={value}>{value}</option>)}</select></label>}
                {physical && <>
                  <label>City *<input name="city" value={form.city} onChange={change} maxLength={100} required /></label>
                  <label>State / Union Territory *<input name="state" value={form.state} onChange={change} maxLength={100} required /></label>
                  <label>PIN Code *<input name="pincode" inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} value={form.pincode} onChange={change} required /></label>
                </>}
              </div>
              <button type="submit" className="donation-submit">{saving ? "Posting Request..." : "Submit Request"}</button>
            </fieldset>
          </form>
        </section>}
      </div>}
    </section>
  );
}
