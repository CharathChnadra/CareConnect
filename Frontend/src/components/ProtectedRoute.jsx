
import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

function ProtectedRoute({ allowedRoles }) {
  const location = useLocation();

  const token = sessionStorage.getItem("careconnect_token");
  const storedUser = sessionStorage.getItem("careconnect_user");

  const getUser = () => {
    try {
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  };

  const user = getUser();

  // Redirect if user is not logged in
  if (!token || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          message: "Please log in to continue.",
          from: location.pathname,
        }}
      />
    );
  }

  // Check role-based access
  if (
    allowedRoles &&
    !allowedRoles.includes(user.role)
  ) {
    return <Navigate to="/profile" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
