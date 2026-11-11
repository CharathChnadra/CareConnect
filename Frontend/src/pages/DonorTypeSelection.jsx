
import { useNavigate } from "react-router-dom";
import "../styles/Selection.css";

function DonorTypeSelection() {
    const navigate = useNavigate();

    const donorTypes = [
        {
            type: "individual",
            icon: "👤",
            title: "Individual",
            description: "Donate personal belongings, food, money and other resources."
        },
        {
            type: "organization",
            icon: "🏢",
            title: "Organization",
            description: "Donate through companies, businesses, institutions or groups."
        }
    ];

    return (
        <div className="selection-page">
            <div className="selection-container">
                <h1>Who Are You?</h1>
                <p>Select how you want to register as a donor.</p>

                <div className="selection-grid">
                    {donorTypes.map((item) => (
                        <div className="selection-card" key={item.type}>
                            <div className="selection-icon">{item.icon}</div>
                            <h2>{item.title}</h2>
                            <p>{item.description}</p>

                            <button
                                onClick={() =>
                                    navigate(`/register?role=donor&type=${item.type}`)
                                }
                            >
                                Continue
                            </button>
                        </div>
                    ))}
                </div>

                <button
                    className="back-btn"
                    onClick={() => navigate("/roles")}
                >
                    ← Back
                </button>
            </div>
        </div>
    );
}

export default DonorTypeSelection;
