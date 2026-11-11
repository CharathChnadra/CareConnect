
import { Routes, Route } from "react-router-dom";

import Home from "./pages/Home";
import RoleSelection from "./pages/RoleSelection";
import DonorTypeSelection from "./pages/DonorTypeSelection";
import ReceiverCategorySelection from "./pages/ReceiverCategorySelection";
import Login from "./pages/Login";
import Register from "./pages/Register";

function App() {
    return (
        <Routes>
            <Route path="/" element={<Home />} />

            <Route path="/roles" element={<RoleSelection />} />

            <Route
                path="/donor-type"
                element={<DonorTypeSelection />}
            />

            <Route
                path="/receiver-category"
                element={<ReceiverCategorySelection />}
            />

            <Route path="/login" element={<Login />} />

            <Route path="/register" element={<Register />} />
        </Routes>
    );
}

export default App;
