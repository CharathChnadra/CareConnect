
import express from "express";

import {
  getStates,
  getDistricts
} from "../controllers/locationController.js";

const router = express.Router();

// Fetch all states and Union Territories
router.get("/states", getStates);

// Fetch districts for a selected state
router.get("/districts/:stateCode", getDistricts);

export default router;
