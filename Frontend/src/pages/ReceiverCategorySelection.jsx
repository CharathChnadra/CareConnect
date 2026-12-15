
import { useNavigate } from "react-router-dom";
import "../styles/Selection.css";

function ReceiverCategorySelection() {
  const navigate = useNavigate();

  const categories = [
    {
      value: "NGO & Charitable Organization",
      icon: "🏢",
      title: "NGOs & Charitable Organizations",
      description:
        "Register your NGO or charitable organization to receive donations and support communities."
    },
    {
      value: "Orphanage & Child Care Home",
      icon: "🏠",
      title: "Orphanages & Child Care Homes",
      description:
        "Register your child care home to receive food, clothes, educational materials and other donations."
    },
    {
      value: "Shelter & Rehabilitation Center",
      icon: "🏡",
      title: "Shelters & Rehabilitation Centers",
      description:
        "Register your shelter or rehabilitation center to receive essential supplies and resources."
    },
    {
      value: "Community Kitchen & Food Bank",
      icon: "🍱",
      title: "Community Kitchens & Food Banks",
      description:
        "Register your community kitchen or food bank to receive food and other essential donations."
    },
    {
      value: "Old Age Home & Elderly Care Center",
      icon: "👵",
      title: "Old Age Homes & Elderly Care Centers",
      description: "Support homes and centers caring for senior citizens."
    },
    {
      value: "Educational & Student Support Institution",
      icon: "🎓",
      title: "Educational & Student Support Institutions",
      description: "Register an educational organization supporting students in need."
    },
    {
      value: "Healthcare & Disability Support Organization",
      icon: "🏥",
      title: "Healthcare & Disability Support Organizations",
      description: "Register a charitable healthcare or disability support organization."
    },
    {
      value: "Animal Shelter & Welfare Organization",
      icon: "🐾",
      title: "Animal Shelters & Welfare Organizations",
      description: "Register an animal rescue, shelter or welfare organization."
    }
  ];

  const handleSelection = (category) => {
    navigate(
      `/register?role=receiver&category=${encodeURIComponent(category)}`
    );
  };

  return (
    <div className="selection-page">
      <div className="selection-container">

        {/* Circular Back Arrow */}
        <button
          type="button"
          className="selection-back"
          aria-label="Back to role selection"
          onClick={() => navigate("/roles")}
        >
          ←
        </button>

        {/* Heading */}
        <h1>Select Your Category</h1>
        <p>
          Which type of organization are you registering?
        </p>

        {/* Receiver Categories */}
        <div className="selection-grid">
          {categories.map((item) => (
            <button
              type="button"
              className="selection-card"
              key={item.value}
              onClick={() => handleSelection(item.value)}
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

export default ReceiverCategorySelection;
