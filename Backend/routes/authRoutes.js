
import express from "express";
import { registerUser, loginUser, getProfile, verifyOTP, resendOTP } from "../controllers/authControllers.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Registration API
router.post("/register", registerUser);

router.post("/verify-otp", verifyOTP);

router.post("/resend-otp", resendOTP);

router.post("/login", loginUser);

router.get("/profile", protect, getProfile);

export default router;
