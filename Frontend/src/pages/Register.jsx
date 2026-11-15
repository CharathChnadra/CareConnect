
import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import api from "../services/api";
import "../styles/Register.css";


const receiverCategories = [
  "NGO & Charitable Organization",
  "Orphanage & Child Care Home",
  "Shelter & Rehabilitation Center",
  "Community Kitchen & Food Bank",
];

function Register() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const role = searchParams.get("role")?.toLowerCase();
  const userType = searchParams.get("type")?.toLowerCase();
  const category = searchParams.get("category");

  const isDonor = role === "donor";
  const isReceiver = role === "receiver";
  const isOrganization =
    (isDonor && userType === "organization") || isReceiver;

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Location dropdown states
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [selectedStateCode, setSelectedStateCode] = useState("");
  const [loadingStates, setLoadingStates] = useState(true);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [locationError, setLocationError] = useState("");

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    organizationName: "",
    registrationNumber: "",
  });

  // Fetch all states on page load
  useEffect(() => {
    const controller = new AbortController();

    const fetchStates = async () => {
      try {
        setLoadingStates(true);
        setLocationError("");

        const response = await api.get("/locations/states", {
          signal: controller.signal,
        });

        if (
          response.data.success &&
          Array.isArray(response.data.states)
        ) {
          setStates(response.data.states);
        } else {
          setLocationError("Unable to load states.");
        }
      } catch (err) {
        if (err.code !== "ERR_CANCELED") {
          console.error("States API error:", err);
          setLocationError(
            "Failed to load states. Check your backend connection."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingStates(false);
        }
      }
    };

    fetchStates();

    return () => controller.abort();
  }, []);

  // Fetch districts whenever the selected state changes
  useEffect(() => {
  if (!selectedStateCode) {
    return;
  }

    const controller = new AbortController();

    const fetchDistricts = async () => {
      try {
        setLoadingDistricts(true);
        setLocationError("");

        const response = await api.get(
          `/locations/districts/${encodeURIComponent(selectedStateCode)}`,
          { signal: controller.signal }
        );

        if (
          response.data.success &&
          Array.isArray(response.data.districts)
        ) {
          setDistricts(response.data.districts);
        } else {
          setDistricts([]);
          setLocationError("Unable to load districts.");
        }
      } catch (err) {
        if (err.code !== "ERR_CANCELED") {
          console.error("Districts API error:", err);
          setDistricts([]);
          setLocationError(
            "Failed to load districts. Please try another state."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingDistricts(false);
        }
      }
    };

    fetchDistricts();

    return () => controller.abort();
  }, [selectedStateCode]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // State selection handler
  const handleStateChange = (e) => {
  const stateCode = e.target.value;

  const selectedState = states.find(
    (state) => String(state.stateCode) === stateCode
  );

  setSelectedStateCode(stateCode);
  setDistricts([]);
  setLoadingDistricts(false);
  setLocationError("");

  setFormData((prev) => ({
    ...prev,
    state: selectedState?.stateName || "",
    city: "",
  }));
};

  // District selection handler
  const handleDistrictChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      city: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");

    const email = formData.email.trim().toLowerCase();
    const phone = formData.phone.trim();
    const pincode = formData.pincode.trim();

    if (!/^\d{10}$/.test(phone)) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (!selectedStateCode || !formData.state) {
      setError("Please select your state.");
      return;
    }

    if (!formData.city) {
      setError("Please select your district.");
      return;
    }

    if (pincode && !/^\d{6}$/.test(pincode)) {
      setError("Please enter a valid 6-digit pincode.");
      return;
    }

    const registrationData = {
      fullName: formData.fullName.trim(),
      email,
      phone,
      password: formData.password,
      address: formData.address.trim(),
      city: formData.city.trim(),
      state: formData.state.trim(),
      pincode,
      role: isDonor ? "Donor" : "Receiver",
    };

    if (isDonor) {
      registrationData.donorCategory =
        userType === "individual"
          ? "Individual"
          : "Organization";
    }

    if (isReceiver) {
      registrationData.receiverCategory = category;
    }

    if (isOrganization) {
      registrationData.organizationName =
        formData.organizationName.trim();

      if (formData.registrationNumber.trim()) {
        registrationData.registrationNumber =
          formData.registrationNumber.trim();
      }
    }

    try {
      setLoading(true);

      const response = await api.post(
        "/auth/register",
        registrationData
      );

      if (response.status === 201 && response.data.success) {
        navigate(
          `/verify-otp?email=${encodeURIComponent(email)}`
        );
      } else {
        setError(
          response.data.message || "Registration failed."
        );
      }
    } catch (err) {
      console.error("Registration error:", err);

      setError(
        err.response?.data?.message ||
          (err.response
            ? "Registration failed. Please check your details."
            : "Cannot connect to server. Check if backend is running.")
      );
    } finally {
      setLoading(false);
    }
  };

  if (!["donor", "receiver"].includes(role)) {
    return (
      <div className="invalid-selection">
        <h2>Please select a valid registration role.</h2>
        <button onClick={() => navigate("/roles")}>
          Go Back
        </button>
      </div>
    );
  }

  if (
    isDonor &&
    !["individual", "organization"].includes(userType)
  ) {
    return (
      <div className="invalid-selection">
        <h2>Invalid donor selection.</h2>
        <button onClick={() => navigate("/donor-type")}>
          Go Back
        </button>
      </div>
    );
  }

  if (isReceiver && !receiverCategories.includes(category)) {
    return (
      <div className="invalid-selection">
        <h2>Invalid receiver category.</h2>
        <button onClick={() => navigate("/receiver-category")}>
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="register-page">
      <div className="register-container">
        <div className="register-header">
          <h1>
            Care<span>Connect</span>
          </h1>
          <p>Together, we can make a difference.</p>
        </div>

        <div className="register-form">
          <div className="form-heading">
            <h2>
              {isDonor
                ? "Donor Registration"
                : "Receiver Registration"}
            </h2>
            <p className="form-subtitle">
              Create your account to get started.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="fullName">Full Name</label>
              <input
                type="text"
                id="fullName"
                name="fullName"
                placeholder="Enter your full name"
                value={formData.fullName}
                onChange={handleChange}
                autoComplete="name"
                required
              />
            </div>

            {isOrganization && (
              <>
                <div className="form-group">
                  <label htmlFor="organizationName">
                    Organization Name
                  </label>
                  <input
                    type="text"
                    id="organizationName"
                    name="organizationName"
                    placeholder="Enter organization name"
                    value={formData.organizationName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="registrationNumber">
                    Registration Number (Optional)
                  </label>
                  <input
                    type="text"
                    id="registrationNumber"
                    name="registrationNumber"
                    placeholder="Enter registration number"
                    value={formData.registrationNumber}
                    onChange={handleChange}
                  />
                </div>
              </>
            )}

            {isReceiver && (
              <div className="form-group">
                <label htmlFor="category">
                  Selected Category
                </label>
                <input
                  type="text"
                  id="category"
                  value={category}
                  readOnly
                  className="readonly-input"
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input
                type="email"
                id="email"
                name="email"
                placeholder="Enter your email address"
                value={formData.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="phone">Phone Number</label>
              <input
                type="tel"
                id="phone"
                name="phone"
                placeholder="Enter 10-digit phone number"
                value={formData.phone}
                onChange={handleChange}
                maxLength={10}
                inputMode="numeric"
                autoComplete="tel"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="address">Address</label>
              <textarea
                id="address"
                name="address"
                placeholder="Enter your complete address"
                value={formData.address}
                onChange={handleChange}
                autoComplete="street-address"
                required
              />
            </div>

            {/* State Dropdown */}
            <div className="form-group">
              <label htmlFor="state">State / Union Territory</label>
              <select
                id="state"
                name="state"
                value={selectedStateCode}
                onChange={handleStateChange}
                disabled={loadingStates}
                required
              >
                <option value="">
                  {loadingStates
                    ? "Loading states..."
                    : "Select your state"}
                </option>

                {states.map((state) => (
                  <option
                    key={state.stateCode}
                    value={state.stateCode}
                  >
                    {state.label || state.stateName}
                  </option>
                ))}
              </select>
            </div>

            {/* District Dropdown */}
            <div className="form-group">
              <label htmlFor="city">City / District</label>
              <select
                id="city"
                name="city"
                value={formData.city}
                onChange={handleDistrictChange}
                disabled={
                  !selectedStateCode || loadingDistricts
                }
                required
              >
                <option value="">
                  {!selectedStateCode
                    ? "Select a state first"
                    : loadingDistricts
                      ? "Loading districts..."
                      : "Select your district"}
                </option>

                {districts.map((district) => (
                  <option
                    key={district.districtCode}
                    value={district.districtName}
                  >
                    {district.districtName}
                  </option>
                ))}
              </select>
            </div>

            {locationError && (
              <p className="error-message" role="alert">
                {locationError}
              </p>
            )}

            <div className="form-group">
              <label htmlFor="pincode">Pincode</label>
              <input
                type="text"
                id="pincode"
                name="pincode"
                placeholder="Enter 6-digit pincode"
                value={formData.pincode}
                onChange={handleChange}
                maxLength={6}
                inputMode="numeric"
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>

              <div className="password-wrapper">
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  placeholder="Create a password"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowPassword((prev) => !prev)
                  }
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="submit-btn"
              disabled={
                loading ||
                loadingStates ||
                loadingDistricts ||
                Boolean(locationError)
              }
            >
              {loading
                ? "Creating Account..."
                : "Create Account"}
            </button>
          </form>

          <p className="login-link">
            Already have an account?
            <span onClick={() => navigate("/login")}>
              {" "}Login
            </span>
          </p>

          <button
            type="button"
            className="register-back"
            onClick={() =>
              navigate(
                isDonor
                  ? "/donor-type"
                  : "/receiver-category"
              )
            }
          >
            ← Back
          </button>
        </div>
      </div>
    </div>
  );
}

export default Register;
