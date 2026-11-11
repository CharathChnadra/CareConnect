
import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import "../styles/Register.css";

function Register() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const role = searchParams.get("role");
    const userType = searchParams.get("type");
    const category = searchParams.get("category");

    const [formData, setFormData] = useState({
        fullName: "",
        email: "",
        password: "",
        phone: "",
        address: "",
        organizationName: ""
    });

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        const registrationData = {
            ...formData,
            role,
            ...(role === "donor" ? { userType } : {}),
            ...(role === "receiver" ? { category } : {})
        };

        console.log("Registration Data:", registrationData);

        alert("Registration form submitted!");

    };

    // Validate registration URL
    if (
        role === "donor" && !["individual", "organization"].includes(userType)
    ) {
        return <h2>Invalid donor selection. Please select again.</h2>;
    }

    if (
        role === "receiver" &&
        !["NGO", "Orphanage", "Shelter", "Community Kitchen", "Other"].includes(category)
    ) {
        return <h2>Invalid receiver category. Please select again.</h2>;
    }

    if (!["donor", "receiver"].includes(role)) {
        return <h2>Please select a valid registration role.</h2>;
    }

    return (
        <div className="register-page">

            <div className="register-container">

                <div className="register-header">
                    <h1>
                        Care<span>Connect</span>
                    </h1>

                    <p>
                        Create your account and start making a difference.
                    </p>
                </div>

                <div className="register-form">

                    <h2>
                        {role === "donor"
                            ? "Donor Registration"
                            : "Receiver Registration"}
                    </h2>

                    <p className="form-subtitle">
                        Please provide your details below.
                    </p>

                    <form onSubmit={handleSubmit}>

                        {/* Donor - Individual */}
                        {role === "donor" && userType === "individual" && (
                            <div className="form-group">
                                <label>Full Name</label>

                                <input
                                    type="text"
                                    name="fullName"
                                    placeholder="Enter your full name"
                                    value={formData.fullName}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        )}

                        {/* Donor - Organization */}
                        {role === "donor" && userType === "organization" && (
                            <div className="form-group">
                                <label>Organization Name</label>

                                <input
                                    type="text"
                                    name="organizationName"
                                    placeholder="Enter organization name"
                                    value={formData.organizationName}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        )}

                        {/* Receiver */}
                        {role === "receiver" && (
                            <>
                                <div className="form-group">
                                    <label>Organization Name</label>

                                    <input
                                        type="text"
                                        name="organizationName"
                                        placeholder="Enter organization name"
                                        value={formData.organizationName}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Selected Category</label>

                                    <input
                                        type="text"
                                        value={category}
                                        readOnly
                                    />
                                </div>
                            </>
                        )}

                        {/* Email */}
                        <div className="form-group">
                            <label>Email Address</label>

                            <input
                                type="email"
                                name="email"
                                placeholder="Enter your email"
                                value={formData.email}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* Phone */}
                        <div className="form-group">
                            <label>Phone Number</label>

                            <input
                                type="tel"
                                name="phone"
                                placeholder="Enter your phone number"
                                value={formData.phone}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* Address */}
                        <div className="form-group">
                            <label>Address</label>

                            <textarea
                                name="address"
                                placeholder="Enter your address"
                                value={formData.address}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* Password */}
                        <div className="form-group">
                            <label>Password</label>

                            <input
                                type="password"
                                name="password"
                                placeholder="Create a password"
                                value={formData.password}
                                onChange={handleChange}
                                minLength="6"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="submit-btn"
                        >
                            Create Account
                        </button>

                    </form>

                    <p className="login-link">
                        Already have an account?

                        <span onClick={() => navigate("/login")}>
                            {" "}Login
                        </span>
                    </p>

                </div>
            </div>
        </div>
    );
}

export default Register;
