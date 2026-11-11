
import { useNavigate } from "react-router-dom";
import "../styles/Selection.css";

function ReceiverCategorySelection() {
    const navigate = useNavigate();

    const categories = [
        {
            value: "NGO",
            icon: "🏢",
            title: "NGO & Charitable Organizations",
            description: "Organizations supporting communities and social causes."
        },
        {
            value: "Orphanage",
            icon: "🏠",
            title: "Orphanages & Child Care Homes",
            description: "Homes supporting children who need care."
        },
        {
            value: "Shelter",
            icon: "🏡",
            title: "Shelters & Rehabilitation Centers",
            description: "Centers providing safety and rehabilitation."
        },
        {
            value: "Community Kitchen",
            icon: "🍱",
            title: "Community Kitchens & Food Banks",
            description: "Groups providing food and meals to communities."
        },
        {
            value: "Other",
            icon: "❤️",
            title: "Other Organizations",
            description: "Other verified groups that need donations."
        }
    ];

    return (
        <div className="selection-page">
            <div className="selection-container">
                <h1>Select Your Category</h1>
                <p>Which type of organization are you registering?</p>

                <div className="selection-grid">
                    {categories.map((item) => (
                        <div className="selection-card" key={item.value}>
                            <div className="selection-icon">{item.icon}</div>
                            <h2>{item.title}</h2>
                            <p>{item.description}</p>

                            <button
                                onClick={() =>
                                    navigate(
                                        `/register?role=receiver&category=${encodeURIComponent(item.value)}`
                                    )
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

export default ReceiverCategorySelection;
