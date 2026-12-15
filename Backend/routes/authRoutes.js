
import express from "express";

import {
  registerUser,
  loginUser,
  getProfile,
  getPublicProfile,
  updateProfile,
  requestEmailChange,
  verifyEmailChange,
  verifyOTP,
  resendOTP,
  requestRegistrationOTP
} from "../controllers/authControllers.js";

import { googleLogin } from "../controllers/googleAuthController.js";

import {
  forgotPassword,
  verifyResetOTP,
  resetPassword
} from "../controllers/passwordResetController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Registration OTP
router.post("/send-registration-otp", requestRegistrationOTP);
router.post("/verify-otp", verifyOTP);
router.post("/resend-otp", resendOTP);

// Registration
router.post("/register", registerUser);

// Authentication
router.post("/login", loginUser);
router.post("/google", googleLogin);

// Forgot Password
router.post("/forgot-password", forgotPassword);
router.post("/verify-reset-otp", verifyResetOTP);
router.post("/reset-password", resetPassword);

// Protected profile
router.get("/profile", protect, getProfile);
router.patch("/profile", protect, updateProfile);
router.post("/profile/email/request", protect, requestEmailChange);
router.post("/profile/email/verify", protect, verifyEmailChange);
router.get("/users/:id/profile", protect, getPublicProfile);

export default router;
