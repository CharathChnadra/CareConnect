import express from "express";

import {
  createDonation,
  getAvailableDonations,
  getMyDonations,
  getAcceptedDonations,
  getDonationById,
  acceptDonation,
  cancelDonation,
  completeDonation
} from "../controllers/donationController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// All donation routes require authentication
router.use(protect);

// Create donation
router.post("/", createDonation);

// Get available donations
router.get("/", getAvailableDonations);

// Get donor's donations
router.get("/my", getMyDonations);

// Get receiver's accepted donations
router.get("/accepted", getAcceptedDonations);

// Get a single donation
router.get("/:id", getDonationById);

// Accept donation
router.patch("/:id/accept", acceptDonation);

// Cancel donation or reservation
router.patch("/:id/cancel", cancelDonation);

// Complete donation
router.patch("/:id/complete", completeDonation);

export default router;