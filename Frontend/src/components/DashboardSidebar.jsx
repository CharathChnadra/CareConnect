import { NavLink, useNavigate } from "react-router-dom";
import { HeartHandshake, House, PlusCircle, ClipboardList, UserRound, Search } from "lucide-react";

export default function DashboardSidebar({ role, active = "home", onSelect }) {
  const navigate = useNavigate();
  const dashboard = role === "Donor" ? "/donor/dashboard" : "/receiver/dashboard";
  const items = role === "Receiver"
    ? [
        { key: "home", label: "Home", Icon: House },
        { key: "browse", label: "Available Donations", Icon: Search },
        { key: "requests", label: "Request Donations", Icon: ClipboardList }
      ]
    : [
        { key: "home", label: "Home", Icon: House },
        { key: "create", label: "Create Donation", Icon: PlusCircle },
        { key: "manage", label: "Manage Donation", Icon: ClipboardList }
      ];

  const select = (view) => {
    if (onSelect) {
      onSelect(view);
    } else {
      navigate(view === "home" ? dashboard : `${dashboard}?view=${view}`);
    }
  };

  return (
    <aside className="cc-sidebar" aria-label="Dashboard navigation">
      <NavLink className="cc-sidebar-brand" to={dashboard} onClick={() => onSelect?.("home")}>
        <HeartHandshake size={28} /><span>CareConnect</span>
      </NavLink>
      <nav className="cc-sidebar-links">
        {items.map(({ key, label, Icon }) => (
          <button
            type="button"
            key={key}
            className={`cc-sidebar-link ${active === key ? "active" : ""}`}
            onClick={() => select(key)}
            aria-current={active === key ? "page" : undefined}
          >
            <Icon size={20} /><span>{label}</span>
          </button>
        ))}
        <NavLink to="/profile" className={({ isActive }) => `cc-sidebar-link ${isActive ? "active" : ""}`}>
          <UserRound size={20} /><span>Profile</span>
        </NavLink>
      </nav>
    </aside>
  );
}
