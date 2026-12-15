import express from "express";
import cors from "cors";

// Import API routes
import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import locationRoutes from "./routes/locationRoutes.js";
import donationRoutes from "./routes/donationRoutes.js";
import requestRoutes from "./routes/requestRoutes.js";

// Initialize Express application
const app = express();

// Configure middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Root endpoint
app.get("/", (req, res) => {
    res.status(200).json({
        message: "CareConnect Backend is running successfully!"
    });
});

// Register API routes
app.use("/health", healthRoutes);
app.use("/auth", authRoutes);
app.use("/locations", locationRoutes);
app.use("/donations", donationRoutes);
app.use("/requests", requestRoutes);

// Export the configured application
export default app;