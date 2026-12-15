import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { createRequest, getMyRequests, getDonorRequests, getRequestById, acceptRequest, cancelRequest, completeRequest } from "../controllers/requestController.js";

const router = express.Router();
router.use(protect);
router.post("/", createRequest);
router.get("/mine", getMyRequests);
router.get("/", getDonorRequests);
router.get("/:id", getRequestById);
router.patch("/:id/accept", acceptRequest);
router.patch("/:id/cancel", cancelRequest);
router.patch("/:id/complete", completeRequest);
export default router;
