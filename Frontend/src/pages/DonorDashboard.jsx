
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  HeartHandshake, Package, PlusCircle, ClipboardList,
  UserRound, LogOut, RefreshCw
} from "lucide-react";
import API from "../services/api";
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";
import Toast from "../components/Toast";
import "../styles/Dashboard.css";

const CATEGORIES = [
  "Food & Groceries", "Clothing", "Education",
  "Medical & Healthcare", "Electronics", "Household Essentials",
  "Financial Assistance", "Services & Volunteering",
  "Animal Welfare", "Other Donations"
];

const initialForm = () => ({
  title: "", description: "", category: "Clothing",
  subcategory: "", donationType: "Goods",
  quantity: 1, unit: "Pieces", condition: "Not Applicable",
  amount: "", serviceMode: "In Person", durationHours: "",
  isPerishable: false, itemExpiresAt: "", listingExpiresAt: "",
  stateCode: "", state: "", district: "", city: "",
  locality: "", address: "", pincode: "",
  fulfillmentMethod: "Pickup"
});

const unpack = (data, key) =>
  Array.isArray(data) ? data : (data?.[key] ?? data?.data?.[key] ?? []);

const messageOf = e =>
  e.response?.data?.message || e.message || "Something went wrong.";

function Field({
  label, name, value, onChange, children,
  full, multiline, required, disabled, type = "text",
  min, step, placeholder, maxLength
}) {
  return (
    <label className={full ? "field-full" : ""}>
      {label}
      {children ? (
        <select name={name} value={value} onChange={onChange}
          required={required} disabled={disabled}>
          {children}
        </select>
      ) : multiline ? (
        <textarea name={name} value={value} onChange={onChange}
          required={required} rows={3} />
      ) : (
        <input name={name} value={value} onChange={onChange}
          type={type} min={min} step={step} required={required}
          placeholder={placeholder} maxLength={maxLength} />
      )}
    </label>
  );
}

export default function DonorDashboard() {
  const navigate = useNavigate();

  const [user] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("careconnect_user") || "{}");
    } catch {
      return {};
    }
  });

  const [donations, setDonations] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState({ message: "", type: "success" });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [category, setCategory] = useState("All");

  const notify = (message, type = "success") =>
    setNotice({ message, type });

  const refresh = async () => {
    const { data } = await API.get("/donations/my");
    setDonations(unpack(data, "donations"));
  };

  useEffect(() => {
    let active = true;

    API.get("/donations/my")
      .then(({ data }) => {
        if (active) setDonations(unpack(data, "donations"));
      })
      .catch(e => {
        if (active) notify(messageOf(e), "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!showForm) return;

    let active = true;

    API.get("/locations/states")
      .then(({ data }) => {
        if (!active) return;
        setStates(unpack(data, "states").map(s => ({
          code: String(s.stateCode ?? s.code ?? s.stateName ?? s.name ?? s),
          name: s.stateName ?? s.name ?? s.state ?? s
        })));
      })
      .catch(e => {
        if (active) notify(messageOf(e), "error");
      });

    return () => { active = false; };
  }, [showForm]);

  useEffect(() => {
    if (!showForm || !form.stateCode) return;

    let active = true;

    API.get(`/locations/districts/${encodeURIComponent(form.stateCode)}`)
      .then(({ data }) => {
        if (!active) return;
        setDistricts(unpack(data, "districts").map(d =>
          typeof d === "string"
            ? d
            : d.districtName ?? d.name ?? d.district
        ));
      })
      .catch(e => {
        if (active) notify(messageOf(e), "error");
      });

    return () => { active = false; };
  }, [form.stateCode, showForm]);

  const change = e => {
    const { name, value, type, checked } = e.target;

    if (name === "stateCode") {
      setDistricts([]);
      setForm(f => ({
        ...f,
        stateCode: value,
        state: states.find(s => s.code === value)?.name || "",
        district: ""
      }));
    } else {
      setForm(f => ({
        ...f,
        [name]: type === "checkbox" ? checked : value
      }));
    }
  };

  const physical =
    form.donationType === "Goods" ||
    (form.donationType === "Service" && form.serviceMode !== "Online");

  const submit = async e => {
    e.preventDefault();

    const now = Date.now();

    if (physical && (
      !form.state || !form.district || !form.city.trim() ||
      !form.locality.trim() || !form.address.trim() ||
      !/^[1-9][0-9]{5}$/.test(form.pincode)
    )) {
      return notify("Complete all location fields with a valid 6-digit PIN code.", "error");
    }

    if (form.donationType === "Goods" &&
      (!Number.isInteger(+form.quantity) || +form.quantity < 1)) {
      return notify("Enter a positive whole-number quantity.", "error");
    }

    if (form.donationType === "Money" && !(+form.amount >= 0.01)) {
      return notify("Enter an amount of at least ₹0.01.", "error");
    }

    if (form.donationType === "Goods" && form.isPerishable &&
      (!form.itemExpiresAt || new Date(form.itemExpiresAt).getTime() <= now)) {
      return notify("Choose a future item expiry date.", "error");
    }

    if (form.listingExpiresAt &&
      new Date(form.listingExpiresAt).getTime() <= now) {
      return notify("Choose a future listing deadline.", "error");
    }

    if (form.donationType === "Goods" && form.isPerishable &&
      form.listingExpiresAt &&
      new Date(form.listingExpiresAt) > new Date(form.itemExpiresAt)) {
      return notify("Listing deadline cannot exceed item expiry.", "error");
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      subcategory: form.subcategory.trim(),
      donationType: form.donationType
    };

    if (form.listingExpiresAt) {
      payload.listingExpiresAt = new Date(form.listingExpiresAt).toISOString();
    }

    if (form.donationType === "Goods") {
      Object.assign(payload, {
        quantity: +form.quantity,
        unit: form.unit.trim(),
        condition: form.condition,
        isPerishable: form.isPerishable,
        ...(form.isPerishable
          ? { itemExpiresAt: new Date(form.itemExpiresAt).toISOString() }
          : {})
      });
    }

    if (form.donationType === "Money") {
      payload.amount = +form.amount;
    }

    if (form.donationType === "Service") {
      payload.serviceDetails = {
        mode: form.serviceMode,
        ...(form.durationHours !== ""
          ? { durationHours: +form.durationHours }
          : {})
      };
    }

    if (physical) {
      payload.location = Object.fromEntries(
        ["state", "district", "city", "locality", "address", "pincode"]
          .map(k => [k, form[k].trim()])
      );
      payload.fulfillmentMethod = form.fulfillmentMethod;
    }

    setSaving(true);

    try {
      await API.post("/donations", payload);
      setForm(initialForm());
      setDistricts([]);
      setShowForm(false);

      try {
        await refresh();
        notify("Donation created successfully!");
      } catch {
        notify("Donation created, but the list could not be refreshed.", "error");
      }
    } catch (e) {
      notify(messageOf(e), "error");
    } finally {
      setSaving(false);
    }
  };

  const update = async (id, action) => {
    const question = action === "complete"
      ? "Mark this donation as completed?"
      : "Cancel this donation?";

    if (!window.confirm(question)) return;

    setBusyId(id);

    try {
      await API.patch(`/donations/${id}/${action}`);

      try {
        await refresh();
        notify(`Donation ${action === "complete" ? "completed" : "cancelled"} successfully!`);
      } catch {
        notify("Action succeeded, but the list could not be refreshed.", "error");
      }
    } catch (e) {
      notify(messageOf(e), "error");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() =>
    donations.filter(d =>
      (status === "All" || d.status === status) &&
      (category === "All" || d.category === category) &&
      [d.title, d.description, d.category, d.donationType]
        .some(v => String(v ?? "").toLowerCase()
          .includes(search.toLowerCase().trim()))
    ),
    [donations, search, status, category]
  );

  const count = s => donations.filter(d => d.status === s).length;
  const options = values => values.map(v =>
    <option key={v} value={v}>{v}</option>
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } catch (e) {
      notify(messageOf(e), "error");
    } finally {
      setRefreshing(false);
    }
  };

  const logout = () => {
    sessionStorage.removeItem("careconnect_token");
    sessionStorage.removeItem("careconnect_user");
    navigate("/login", { replace: true });
  };

  return (
    <div className="dashboard-page">
      <Toast
        message={notice.message}
        type={notice.type}
        onClose={() => setNotice({ message: "", type: "success" })}
      />

      <header className="dashboard-header">
        <div className="dashboard-brand">
          <HeartHandshake />
          <h2>CareConnect</h2>
        </div>
        <button className="dashboard-logout" onClick={logout}>
          <LogOut size={18} /> Logout
        </button>
      </header>

      <main className="dashboard-main">
        <section className="dashboard-welcome">
          <h1>Welcome, {user.fullName || "Donor"}!</h1>
          <p>Manage your donations and make a difference.</p>
        </section>

        <section className="dashboard-stats">
          {[
            ["Total Donations", donations.length, Package],
            ["Available", count("Available"), PlusCircle],
            ["Reserved", count("Reserved"), ClipboardList],
            ["Completed", count("Completed"), HeartHandshake]
          ].map(([label, value, Icon]) => (
            <div className="stat-card" key={label}>
              <Icon size={28} />
              <h3>{label}</h3>
              <p>{value}</p>
            </div>
          ))}
        </section>

        <h2 className="dashboard-section-title">Quick Actions</h2>

        <section className="dashboard-actions">
          <div className="action-card">
            <PlusCircle />
            <h3>Create Donation</h3>
            <p>Donate goods, money or services.</p>
            <button onClick={() => setShowForm(v => !v)}>
              {showForm ? "Close Form" : "Create Donation"}
            </button>
          </div>

          <div className="action-card">
            <Package />
            <h3>Manage Donations</h3>
            <p>View and update your listings.</p>
            <button onClick={() =>
              document.getElementById("my-donations")?.scrollIntoView({
                behavior: "smooth"
              })
            }>
              View Donations
            </button>
          </div>

          <div className="action-card">
            <UserRound />
            <h3>My Profile</h3>
            <p>View your account details.</p>
            <button onClick={() => navigate("/profile")}>
              View Profile
            </button>
          </div>
        </section>

        {showForm && (
          <section className="dashboard-donation-form">
            <h2>Create New Donation</h2>

            <form className="donation-form" onSubmit={submit}>
              <div className="donation-form-grid">
                <Field full label="Donation Title *" name="title"
                  value={form.title} onChange={change} required />

                <Field full multiline label="Description *"
                  name="description" value={form.description}
                  onChange={change} required />

                <Field label="Category *" name="category"
                  value={form.category} onChange={change}>
                  {options(CATEGORIES)}
                </Field>

                <Field label="Subcategory" name="subcategory"
                  value={form.subcategory} onChange={change} />

                <Field label="Donation Type *" name="donationType"
                  value={form.donationType} onChange={change}>
                  {options(["Goods", "Money", "Service"])}
                </Field>
              </div>

              {form.donationType === "Goods" && (
                <>
                  <h3>Goods Details</h3>
                  <div className="donation-form-grid">
                    <Field label="Quantity *" name="quantity"
                      type="number" min="1" step="1"
                      value={form.quantity} onChange={change} required />

                    <Field label="Unit" name="unit"
                      value={form.unit} onChange={change} />

                    <Field label="Condition" name="condition"
                      value={form.condition} onChange={change}>
                      {options(["Not Applicable", "New", "Like New", "Used"])}
                    </Field>

                    <label className="checkbox-field">
                      <input type="checkbox" name="isPerishable"
                        checked={form.isPerishable} onChange={change} />
                      Perishable item
                    </label>

                    {form.isPerishable && (
                      <Field label="Item Expiry *" name="itemExpiresAt"
                        type="datetime-local" value={form.itemExpiresAt}
                        onChange={change} required />
                    )}
                  </div>
                </>
              )}

              {form.donationType === "Money" && (
                <>
                  <h3>Monetary Donation</h3>
                  <div className="donation-form-grid">
                    <Field label="Amount (INR) *" name="amount"
                      type="number" min="0.01" step="0.01"
                      value={form.amount} onChange={change} required />
                  </div>
                </>
              )}

              {form.donationType === "Service" && (
                <>
                  <h3>Service Details</h3>
                  <div className="donation-form-grid">
                    <Field label="Service Mode *" name="serviceMode"
                      value={form.serviceMode} onChange={change}>
                      {options(["In Person", "Online", "Hybrid"])}
                    </Field>

                    <Field label="Duration (hours)" name="durationHours"
                      type="number" min="0.5" step="0.5"
                      value={form.durationHours} onChange={change} />
                  </div>
                </>
              )}

              <h3>Availability</h3>
              <div className="donation-form-grid">
                <Field label="Listing Deadline (optional)"
                  name="listingExpiresAt" type="datetime-local"
                  value={form.listingExpiresAt} onChange={change} />
              </div>

              {physical && (
                <>
                  <h3>Donation Location</h3>
                  <div className="donation-form-grid">
                    <Field label="State / UT *" name="stateCode"
                      value={form.stateCode} onChange={change} required>
                      <option value="">Select state</option>
                      {states.map(s => (
                        <option key={s.code} value={s.code}>{s.name}</option>
                      ))}
                    </Field>

                    <Field label="District *" name="district"
                      value={form.district} onChange={change}
                      disabled={!form.stateCode} required>
                      <option value="">Select district</option>
                      {options(districts)}
                    </Field>

                    {[
                      ["City / Town *", "city"],
                      ["Area / Locality *", "locality"],
                      ["Street Address / Landmark *", "address"],
                      ["PIN Code *", "pincode"]
                    ].map(([label, name]) => (
                      <Field key={name} label={label} name={name}
                        value={form[name]} onChange={change}
                        required maxLength={name === "pincode" ? 6 : undefined} />
                    ))}

                    <Field label="Pickup / Delivery *"
                      name="fulfillmentMethod"
                      value={form.fulfillmentMethod} onChange={change}>
                      {options(["Pickup", "Delivery", "Both"])}
                    </Field>
                  </div>
                </>
              )}

              <button className="donation-submit" type="submit"
                disabled={saving}>
                {saving ? "Creating..." : "Submit Donation"}
              </button>
            </form>
          </section>
        )}

        <section id="my-donations" className="donation-list-section">
          <div className="dashboard-list-heading">
            <div>
              <h2 className="dashboard-section-title">My Donation Listings</h2>
              <p>Showing {filtered.length} of {donations.length} donations</p>
            </div>

            <button className="dashboard-refresh"
              onClick={handleRefresh} disabled={refreshing}>
              <RefreshCw size={16} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="dashboard-filters">
            <input className="dashboard-search" type="search"
              placeholder="Search donations..." aria-label="Search donations"
              value={search} onChange={e => setSearch(e.target.value)} />

            <select className="dashboard-filter-select"
              aria-label="Status filter" value={status}
              onChange={e => setStatus(e.target.value)}>
              {options(["All", "Available", "Reserved", "Completed", "Cancelled", "Expired"])}
            </select>

            <select className="dashboard-filter-select"
              aria-label="Category filter" value={category}
              onChange={e => setCategory(e.target.value)}>
              {options(["All", ...CATEGORIES])}
            </select>
          </div>

          {loading ? (
            <LoadingSkeleton count={3} />
          ) : !filtered.length ? (
            <EmptyState
              title="No matching donations"
              message="Try changing your filters or create a donation."
              action="Create Donation"
              onAction={() => {
                setShowForm(true);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          ) : (
            <div className="dashboard-actions">
              {filtered.map(d => (
                <article className="action-card donation-card" key={d._id}>
                  <Package />
                  <h3>{d.title}</h3>
                  <p>{d.description}</p>
                  <p><strong>Category:</strong> {d.category}</p>
                  <p><strong>Type:</strong> {d.donationType}</p>

                  <span className={`donation-status ${d.status?.toLowerCase() || ""}`}>
                    {d.status || "Unknown"}
                  </span>

                  {d.location?.city && (
                    <p>
                      <strong>Location:</strong>{" "}
                      {[d.location.city, d.location.district, d.location.state]
                        .filter(Boolean).join(", ")}
                    </p>
                  )}

                  {d.createdAt && (
                    <p>
                      Created: {new Date(d.createdAt).toLocaleDateString("en-IN")}
                    </p>
                  )}

                  <button onClick={() => navigate(`/donations/${d._id}`)}>
                    View Details
                  </button>

                  {d.status === "Available" && (
                    <button disabled={busyId === d._id}
                      onClick={() => update(d._id, "cancel")}>
                      {busyId === d._id ? "Processing..." : "Cancel Donation"}
                    </button>
                  )}

                  {d.status === "Reserved" && (
                    <button disabled={busyId === d._id}
                      onClick={() => update(d._id, "complete")}>
                      {busyId === d._id ? "Processing..." : "Mark Completed"}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
