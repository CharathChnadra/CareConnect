import { Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import RoleSelection from "./pages/RoleSelection";
import DonorTypeSelection from "./pages/DonorTypeSelection";
import ReceiverCategorySelection from "./pages/ReceiverCategorySelection";
import Register from "./pages/Register";
import Login from "./pages/Login";
import VerifyOTP from "./pages/VerifyOTP";
import DonorDashboard from "./pages/DonorDashboard";
import ReceiverDashboard from "./pages/ReciverDashboard";
import Profile from "./pages/Profile";
import DonationDetails from "./pages/DonationDetails";
import ProtectedRoute from "./components/ProtectedRoute";

export default function App() {
  return <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/roles" element={<RoleSelection />} />
    <Route path="/role" element={<Navigate to="/roles" replace />} />
    <Route path="/donor-type" element={<DonorTypeSelection />} />
    <Route path="/receiver-category" element={<ReceiverCategorySelection />} />
    <Route path="/register" element={<Register />} />
    <Route path="/login" element={<Login />} />
    <Route path="/verify-otp" element={<VerifyOTP />} />
    <Route element={<ProtectedRoute />}>
      <Route path="/profile" element={<Profile />} />
      <Route path="/donations/:id" element={<DonationDetails />} />
    </Route>
    <Route element={<ProtectedRoute allowedRoles={["Donor"]} />}>
      <Route path="/donor/dashboard" element={<DonorDashboard />} />
    </Route>
    <Route element={<ProtectedRoute allowedRoles={["Receiver"]} />}>
      <Route path="/receiver/dashboard" element={<ReceiverDashboard />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
