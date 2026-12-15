
import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Eye, EyeOff, CheckCircle2, LockKeyhole } from "lucide-react";
import api from "../services/api";
import "../styles/Register.css";

const receiverCategories = [
  "NGO & Charitable Organization",
  "Orphanage & Child Care Home",
  "Shelter & Rehabilitation Center",
  "Community Kitchen & Food Bank",
  "Old Age Home & Elderly Care Center",
  "Educational & Student Support Institution",
  "Healthcare & Disability Support Organization",
  "Animal Shelter & Welfare Organization"
];

const initialForm = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  organizationName: "",
  registrationNumber: ""
};

function maskEmail(email) {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "";
  const extension = domain.includes(".")
    ? domain.slice(domain.lastIndexOf("."))
    : "";
  return `${name.slice(0, 2)}***@***${extension}`;
}

export default function Register() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const role = params.get("role")?.toLowerCase();
  const userType = params.get("type")?.toLowerCase();
  const category = params.get("category");

  const isDonor = role === "donor";
  const isReceiver = role === "receiver";
  const isOrganization =
    (isDonor && userType === "organization") || isReceiver;

  const [formData, setFormData] = useState(initialForm);
  const [stage, setStage] = useState("email");
  const [otp, setOtp] = useState("");
  const [verificationToken, setVerificationToken] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [selectedStateCode, setSelectedStateCode] = useState("");
  const [loadingStates, setLoadingStates] = useState(true);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [locationError, setLocationError] = useState("");

  const unlocked =
    stage === "verified" &&
    Boolean(verificationToken) &&
    verifiedEmail === formData.email.trim().toLowerCase();

  useEffect(() => {
    const controller = new AbortController();

    async function fetchStates() {
      try {
        setLoadingStates(true);
        const response = await api.get("/locations/states", {
          signal: controller.signal
        });

        if (response.data.success && Array.isArray(response.data.states)) {
          setStates(response.data.states);
        } else {
          setLocationError("Unable to load states.");
        }
      } catch (err) {
        if (err.code !== "ERR_CANCELED") {
          setLocationError("Failed to load states.");
        }
      } finally {
        if (!controller.signal.aborted) setLoadingStates(false);
      }
    }

    fetchStates();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedStateCode) return;

    const controller = new AbortController();

    async function fetchDistricts() {
      try {
        setLoadingDistricts(true);
        const response = await api.get(
          `/locations/districts/${encodeURIComponent(selectedStateCode)}`,
          { signal: controller.signal }
        );

        if (response.data.success && Array.isArray(response.data.districts)) {
          setDistricts(response.data.districts);
        } else {
          setDistricts([]);
          setLocationError("Unable to load districts.");
        }
      } catch (err) {
        if (err.code !== "ERR_CANCELED") {
          setDistricts([]);
          setLocationError("Failed to load districts.");
        }
      } finally {
        if (!controller.signal.aborted) setLoadingDistricts(false);
      }
    }

    fetchDistricts();
    return () => controller.abort();
  }, [selectedStateCode]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError("");
  };

  const handleStateChange = (event) => {
    const code = event.target.value;
    const state = states.find((item) => String(item.stateCode) === code);

    setSelectedStateCode(code);
    setDistricts([]);
    setLocationError("");
    setFormData((prev) => ({
      ...prev,
      state: state?.stateName || "",
      city: "",
      pincode: ""
    }));
  };

  const sendRegistrationOTP = async () => {
    const email = formData.email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }

    try {
      setBusy(true);
      setError("");
      setMessage("");

      await api.post("/auth/send-registration-otp", { email });

      setFormData((prev) => ({ ...prev, email }));
      setOtp("");
      setStage("otp");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to send OTP.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOTP = async (event) => {
    event.preventDefault();

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter a valid six-digit OTP.");
      return;
    }

    try {
      setBusy(true);
      setError("");
      setMessage("");

      const response = await api.post("/auth/verify-otp", {
        email: formData.email,
        otp
      });

      if (response.data.success && response.data.verificationToken) {
        setVerificationToken(response.data.verificationToken);
        setVerifiedEmail(formData.email);
        setExpiresAt(response.data.expiresAt || "");
        setOtp("");
        setStage("verified");
      }
    } catch (err) {
      setError(err.response?.data?.message || "OTP verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const resendOTP = async () => {
    try {
      setBusy(true);
      setError("");
      setMessage("");

      const response = await api.post("/auth/resend-otp", {
        email: formData.email
      });

      setOtp("");
      setMessage(response.data.message || "New OTP sent.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to resend OTP.");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!unlocked || busy) return;

    setError("");

    if (!/^\d{10}$/.test(formData.phone.trim())) {
      setError("Enter a valid 10-digit phone number.");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!selectedStateCode || !formData.city) {
      setError("Select your state and district.");
      return;
    }

    if (formData.pincode && !/^\d{6}$/.test(formData.pincode.trim())) {
      setError("Enter a valid six-digit PIN code.");
      return;
    }

    const currentTime = new Date().getTime();
    if (expiresAt && new Date(expiresAt).getTime() <= currentTime) {
      setError("Email verification expired. Please verify again.");
      setStage("email");
      setVerificationToken("");
      setVerifiedEmail("");
      setExpiresAt("");
      return;
    }

    const payload = {
      ...formData,
      email: formData.email.trim().toLowerCase(),
      fullName: formData.fullName.trim(),
      phone: formData.phone.trim(),
      address: formData.address.trim(),
      pincode: formData.pincode.trim(),
      role: isDonor ? "Donor" : "Receiver",
      verificationToken
    };

    if (isDonor) {
      payload.donorCategory =
        userType === "individual" ? "Individual" : "Organization";
    }

    if (isReceiver) payload.receiverCategory = category;

    if (!isOrganization) {
      delete payload.organizationName;
      delete payload.registrationNumber;
    }

    try {
      setBusy(true);

      const response = await api.post("/auth/register", payload);

      if (response.status === 201 && response.data.success) {
        navigate("/login", {
          replace: true,
          state: {
            message: "Registration successful! Please log in."
          }
        });
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Registration failed."
      );
    } finally {
      setBusy(false);
    }
  };

  if (!["donor", "receiver"].includes(role)) {
    return (
      <div className="invalid-selection">
        <h2>Please select a valid registration role.</h2>
        <button onClick={() => navigate("/roles")}>Go Back</button>
      </div>
    );
  }

  if (isDonor && !["individual", "organization"].includes(userType)) {
    return (
      <div className="invalid-selection">
        <h2>Invalid donor selection.</h2>
        <button onClick={() => navigate("/donor-type")}>Go Back</button>
      </div>
    );
  }

  if (isReceiver && !receiverCategories.includes(category)) {
    return (
      <div className="invalid-selection">
        <h2>Invalid receiver category.</h2>
        <button onClick={() => navigate("/receiver-category")}>Go Back</button>
      </div>
    );
  }

  return (
    <div className="register-page">
      <div className="register-container">
        <div className="register-header">
          <h1>Care<span>Connect</span></h1>
          <p>Together, we can make a difference.</p>
        </div>

        <div className="register-form">
          {stage === "otp" ? (
            <div className="registration-otp-view">
              <div className="form-heading">
                <h2>Verify Your Email</h2>
                <p className="form-subtitle">
                  Enter the six-digit OTP sent to
                </p>
                <strong>{maskEmail(formData.email)}</strong>
              </div>

              <form onSubmit={verifyOTP}>
                <div className="form-group">
                  <label htmlFor="otp">Verification Code</label>
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    placeholder="Enter six-digit OTP"
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/\D/g, ""))
                    }
                    required
                  />
                </div>

                <p className="form-subtitle">
                  Your OTP expires after five minutes.
                </p>

                {error && <p className="error-message" role="alert">{error}</p>}
                {message && <p role="status">{message}</p>}

                <button
                  type="submit"
                  className="submit-btn"
                  disabled={busy || otp.length !== 6}
                >
                  {busy ? "Verifying..." : "Verify OTP"}
                </button>

                <button
                  type="button"
                  className="register-back"
                  onClick={resendOTP}
                  disabled={busy}
                >
                  Resend Code
                </button>

                <button
                  type="button"
                  className="register-back"
                  onClick={() => {
                    setStage("email");
                    setError("");
                    setMessage("");
                  }}
                >
                  ← Change Email
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="form-heading">
                <h2>
                  {isDonor ? "Donor Registration" : "Receiver Registration"}
                </h2>
                <p className="form-subtitle">
                  Create your account to get started.
                </p>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label htmlFor="email">Email Address</label>
                  <div className="email-verify-row">
                    <input
                      type="email"
                      id="email"
                      name="email"
                      placeholder="Enter email address"
                      value={formData.email}
                      onChange={handleChange}
                      readOnly={unlocked}
                      autoComplete="email"
                      required
                    />

                    {unlocked ? (
                      <span className="email-verified">
                        <CheckCircle2 size={18} />
                        Verified
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="email-verify-btn"
                        onClick={sendRegistrationOTP}
                        disabled={busy}
                      >
                        {busy ? "Sending..." : "Verify"}
                      </button>
                    )}
                  </div>
                </div>

                <fieldset className="registration-details" disabled={!unlocked}>
                  <div className="registration-details-heading">
                    <LockKeyhole size={17} />
                    <strong>Additional Registration Details</strong>
                  </div>

                  {!unlocked && (
                    <p className="form-subtitle">
                      Verify your email to unlock these fields.
                    </p>
                  )}

                  <div className="form-group">
                    <label htmlFor="fullName">Full Name</label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      placeholder="Enter your full name"
                      value={formData.fullName}
                      onChange={handleChange}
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
                          id="organizationName"
                          name="organizationName"
                          value={formData.organizationName}
                          onChange={handleChange}
                          placeholder="Enter organization name"
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor="registrationNumber">
                          Registration Number (Optional)
                        </label>
                        <input
                          id="registrationNumber"
                          name="registrationNumber"
                          value={formData.registrationNumber}
                          onChange={handleChange}
                        />
                      </div>
                    </>
                  )}

                  {isReceiver && (
                    <div className="form-group">
                      <label>Selected Category</label>
                      <input
                        value={category}
                        readOnly
                        className="readonly-input"
                      />
                    </div>
                  )}

                  <div className="form-group">
                    <label htmlFor="phone">Phone Number</label>
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      placeholder="Enter 10-digit phone number"
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          phone: e.target.value.replace(/\D/g, "").slice(0, 10)
                        }))
                      }
                      inputMode="numeric"
                      maxLength={10}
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
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="state">State / Union Territory</label>
                    <select
                      id="state"
                      value={selectedStateCode}
                      onChange={handleStateChange}
                      required
                    >
                      <option value="">
                        {loadingStates ? "Loading states..." : "Select state"}
                      </option>
                      {states.map((state) => (
                        <option key={state.stateCode} value={state.stateCode}>
                          {state.label || state.stateName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="city">City / District</label>
                    <select
                      id="city"
                      value={formData.city}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          city: e.target.value,
                          pincode: ""
                        }))
                      }
                      disabled={!unlocked || !selectedStateCode || loadingDistricts}
                      required
                    >
                      <option value="">
                        {loadingDistricts
                          ? "Loading districts..."
                          : "Select district"}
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
                    <p className="error-message">{locationError}</p>
                  )}

                  <div className="form-group">
                    <label htmlFor="pincode">PIN Code</label>
                    <input
                      id="pincode"
                      name="pincode"
                      type="text"
                      placeholder="Enter six-digit PIN code"
                      value={formData.pincode}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          pincode: e.target.value.replace(/\D/g, "").slice(0, 6)
                        }))
                      }
                      inputMode="numeric"
                      maxLength={6}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="password">Password</label>
                    <div className="password-wrapper">
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Create password"
                        value={formData.password}
                        onChange={handleChange}
                        minLength={8}
                        autoComplete="new-password"
                        required
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowPassword((prev) => !prev)}
                      >
                        {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                      </button>
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="confirmPassword">Confirm Password</label>
                    <div className="password-wrapper">
                      <input
                        id="confirmPassword"
                        name="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder="Confirm password"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        minLength={8}
                        autoComplete="new-password"
                        required
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                      >
                        {showConfirmPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                      </button>
                    </div>
                  </div>
                </fieldset>

                {error && <p className="error-message" role="alert">{error}</p>}

                <button
                  type="submit"
                  className="submit-btn"
                  disabled={!unlocked || busy || loadingStates || loadingDistricts}
                >
                  {busy ? "Creating Account..." : "Create Account"}
                </button>
              </form>

              <p className="login-link">
                Already have an account?
                <span onClick={() => navigate("/login")}> Login</span>
              </p>

              <button
                type="button"
                className="register-back"
                onClick={() =>
                  navigate(isDonor ? "/donor-type" : "/receiver-category")
                }
              >
                ← Back
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
