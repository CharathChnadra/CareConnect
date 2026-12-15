
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  HeartHandshake, Package, PlusCircle, ClipboardList,
  RefreshCw
} from "lucide-react";
import API from "../services/api";
import DashboardSidebar from "../components/DashboardSidebar";
import RequestBoard from "../components/RequestBoard";
import LoadingSkeleton from "../components/LoadingSkeleton";
import EmptyState from "../components/EmptyState";
import Toast from "../components/Toast";
import { CATEGORIES, fieldsForCategory } from "../config/donationCategories";
import "../styles/Dashboard.css";
import { getGreeting } from "../utils/greetings";

const initialForm = () => ({
  title: "", description: "", category: "Clothing",
  subcategory: "",
  quantity: 1, unit: "Pieces", condition: "Not Applicable",
  amount: "", serviceMode: "In Person", durationHours: "",
  isPerishable: false, itemExpiresAt: "", expiryHours: "", listingExpiresAt: "",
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
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedView = searchParams.get("view");
  const activeView = ["create", "manage"].includes(requestedView)
    ? requestedView
    : "home";
  const showForm = activeView === "create";
  const selectView = (view) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (view === "home") next.delete("view");
      else next.set("view", view);
      return next;
    });
  };

  const [user, setUser] = useState(() => {
  try {
    return JSON.parse(sessionStorage.getItem("careconnect_user") || "{}");
  } catch {
    return {};
  }
});

useEffect(() => {
  const syncUser = () => {
    try {
      setUser(
        JSON.parse(sessionStorage.getItem("careconnect_user") || "{}")
      );
    } catch {
      setUser({});
    }
  };

  window.addEventListener("focus", syncUser);

  return () => {
    window.removeEventListener("focus", syncUser);
  };
}, []);

  const [donations, setDonations] = useState([]);
  const [form, setForm] = useState(initialForm);
  const categoryFields = fieldsForCategory(form.category);
  const donationType = categoryFields.kind;
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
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

    if (name === "category") {
      const fields = fieldsForCategory(value);
      setForm(current => ({
        ...current, category: value, subcategory: "", quantity: 1,
        unit: fields.unit || "", condition: "Not Applicable", amount: "",
        serviceMode: "In Person", durationHours: "",
        isPerishable: false, itemExpiresAt: "", expiryHours: ""
      }));
    } else if (name === "stateCode") {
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
    donationType === "Goods" ||
    (donationType === "Service" && form.serviceMode !== "Online");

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

    if (donationType === "Goods" &&
      (!Number.isInteger(+form.quantity) || +form.quantity < 1)) {
      return notify("Enter a positive whole-number quantity.", "error");
    }

    if (donationType === "Money" && (!Number.isFinite(+form.amount) || +form.amount < 0.01)) {
      return notify("Enter an amount of at least ₹0.01.", "error");
    }

    const foodExpiryInHours = form.category === "Food & Groceries" && form.isPerishable;
    const expiryTime = foodExpiryInHours
      ? now + Number(form.expiryHours) * 60 * 60 * 1000
      : new Date(form.itemExpiresAt).getTime();
    if (donationType === "Goods" && form.isPerishable &&
      (foodExpiryInHours ? (!Number.isFinite(+form.expiryHours) || +form.expiryHours <= 0 || +form.expiryHours > 720) : !form.itemExpiresAt || expiryTime <= now)) {
      return notify(foodExpiryInHours ? "Enter valid expiry hours (greater than 0, up to 720)." : "Choose a future item expiry date.", "error");
    }

    if (form.listingExpiresAt &&
      new Date(form.listingExpiresAt).getTime() <= now) {
      return notify("Choose a future listing deadline.", "error");
    }

    if (donationType === "Goods" && form.isPerishable &&
      form.listingExpiresAt &&
      new Date(form.listingExpiresAt).getTime() > expiryTime) {
      return notify("Listing deadline cannot exceed item expiry.", "error");
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      subcategory: form.subcategory.trim()
    };

    if (form.listingExpiresAt) {
      payload.listingExpiresAt = new Date(form.listingExpiresAt).toISOString();
    }

    if (donationType === "Goods") {
      Object.assign(payload, {
        quantity: +form.quantity,
        unit: form.unit.trim(),
        condition: form.condition,
        isPerishable: form.isPerishable,
        ...(form.isPerishable
          ? { itemExpiresAt: new Date(expiryTime).toISOString() }
          : {})
      });
    }

    if (donationType === "Money") {
      payload.amount = +form.amount;
    }

    if (donationType === "Service") {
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
      const { data } = await API.post("/donations", payload);
      if (data.donation?._id) {
        setDonations(current => [
          data.donation,
          ...current.filter(donation => donation._id !== data.donation._id)
        ]);
      }
      setForm(initialForm());
      setDistricts([]);
      setSearch("");
      setStatus("All");
      setCategory("All");
      selectView("home");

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

  return (
    <div className="dashboard-page cc-dashboard-layout">
      <Toast
        message={notice.message}
        type={notice.type}
        onClose={() => setNotice({ message: "", type: "success" })}
      />

      <DashboardSidebar role="Donor" active={activeView} onSelect={selectView} />

      <main className="dashboard-main cc-dashboard-content">
        {activeView === "home" && <><section className="dashboard-welcome">
          <h1>{getGreeting()}, {user?.fullName || "Donor"}!</h1>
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

        </>}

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

                <Field label={categoryFields.subcategoryLabel} name="subcategory"
                  value={form.subcategory} onChange={change} />
              </div>

              <h3>{form.category} Details</h3>
              <p className="donation-form-hint">{categoryFields.hint}</p>
              {donationType === "Goods" && (
                <>
                  <div className="donation-form-grid">
                    <Field label={`${categoryFields.quantityLabel} *`} name="quantity"
                      type="number" min="1" step="1"
                      value={form.quantity} onChange={change} required />

                    <Field label="Unit" name="unit"
                      value={form.unit} onChange={change} />

                    {categoryFields.condition && <Field label="Condition" name="condition"
                      value={form.condition} onChange={change}>
                      {options(["Not Applicable", "New", "Like New", "Used"])}
                    </Field>}

                    {categoryFields.expiry && <label className="checkbox-field">
                      <input type="checkbox" name="isPerishable"
                        checked={form.isPerishable} onChange={change} />
                      {form.category === "Food & Groceries" ? "Perishable food / groceries" : "Item has an expiry date"}
                    </label>}

                    {form.isPerishable && (form.category === "Food & Groceries" ? (
                      <Field label="Item expiry (hours from posting) *" name="expiryHours"
                        type="number" min="0.1" step="0.1" value={form.expiryHours}
                        onChange={change} required placeholder="Example: 4" />
                    ) : (
                      <Field label="Item Expiry *" name="itemExpiresAt"
                        type="datetime-local" value={form.itemExpiresAt}
                        onChange={change} required />
                    ))}
                  </div>
                </>
              )}

              {donationType === "Money" && (
                <>
                  <div className="donation-form-grid">
                    <Field label="Amount (INR) *" name="amount"
                      type="number" min="0.01" step="0.01"
                      value={form.amount} onChange={change} required />
                  </div>
                </>
              )}

              {donationType === "Service" && (
                <>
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

        {activeView !== "create" && <section id="my-donations" className="donation-list-section">
          <div className="dashboard-list-heading">
            <div>
              <h2 className="dashboard-section-title">Manage Donations</h2>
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
                selectView("create");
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
                  {d.itemExpiresAt && <p className="donation-expiry"><strong>Item expires:</strong> {new Date(d.itemExpiresAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>}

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

                  <div className="donation-card-actions">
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
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>}
        {activeView !== "create" && <RequestBoard role="Donor" />}
      </main>
    </div>
  );
}
