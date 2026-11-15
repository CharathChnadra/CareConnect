
import { useNavigate } from "react-router-dom";
import "../styles/RoleSelection.css";

function RoleSelection() {
  const navigate = useNavigate();

  return (
    <div className="role-page">
      <div className="role-container">

        <button
          type="button"
          className="circle-back"
          aria-label="Go back"
          onClick={() => navigate("/")}
        >
          ←
        </button>

        <h1>Join CareConnect</h1>
        <p>How would you like to make a difference?</p>

        <div className="role-cards">

          <div
            className="role-card"
            role="button"
            tabIndex={0}
            onClick={() => navigate("/donor-type")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate("/donor-type");
              }
            }}
          >
            <div className="role-icon">💚</div>
            <h2>Donor</h2>
            <p>
              Share resources and help people in need.
            </p>
          </div>

          <div
            className="role-card"
            role="button"
            tabIndex={0}
            onClick={() => navigate("/receiver-category")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate("/receiver-category");
              }
            }}
          >
            <div className="role-icon">🤝</div>
            <h2>Receiver</h2>
            <p>
              Find donations and request the resources
              you need.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}

export default RoleSelection;
