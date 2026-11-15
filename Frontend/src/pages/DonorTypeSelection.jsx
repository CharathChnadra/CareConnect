
import { useNavigate } from "react-router-dom";
import "../styles/Selection.css";

function DonorTypeSelection() {
  const navigate = useNavigate();

  const donorTypes = [
    {
      type: "individual",
      icon: "👤",
      title: "Individual",
      description:
        "Donate food, clothes, books, money, medical supplies and other resources."
    },
    {
      type: "organization",
      icon: "🏢",
      title: "Organization",
      description:
        "Register your company, business, institution or charitable group to support people in need."
    }
  ];

  const handleSelection = (type) => {
    navigate(`/register?role=donor&type=${type}`);
  };

  return (
    <div className="selection-page">
      <div className="selection-container">

        <button
          type="button"
          className="selection-back"
          aria-label="Back to role selection"
          onClick={() => navigate("/roles")}
        >
          ←
        </button>

        <h1>Who Are You?</h1>
        <p>Select how you want to register as a donor.</p>

        <div className="selection-grid">
          {donorTypes.map((item) => (
            <button
              type="button"
              className="selection-card"
              key={item.type}
              onClick={() => handleSelection(item.type)}
            >
              <div className="selection-icon">
                {item.icon}
              </div>

              <h2>{item.title}</h2>
              <p>{item.description}</p>
            </button>
          ))}
        </div>

      </div>
    </div>
  );
}

export default DonorTypeSelection;
