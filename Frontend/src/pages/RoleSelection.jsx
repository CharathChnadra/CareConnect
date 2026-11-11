
import { useNavigate } from "react-router-dom";
import "../styles/RoleSelection.css";

function RoleSelection() {
    const navigate = useNavigate();

    return (
        <div className="role-page">
            <div className="role-container">
                <h1>Join CareConnect</h1>
                <p>How would you like to make a difference?</p>

                <div className="role-cards">
                    <div className="role-card">
                        <div className="role-icon">💚</div>
                        <h2>Donor</h2>
                        <p>Share resources and help people in need.</p>

                        <button onClick={() => navigate("/donor-type")}>
                            Continue as Donor
                        </button>
                    </div>

                    <div className="role-card">
                        <div className="role-icon">🤝</div>
                        <h2>Receiver</h2>
                        <p>Find donations and request the resources you need.</p>

                        <button onClick={() => navigate("/receiver-category")}>
                            Continue as Receiver
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default RoleSelection;
