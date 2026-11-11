
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import connectDB from "./config/db.js";
import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Temporary debugging
app.use((req, res, next) => {
    console.log("Content-Type:", req.headers["content-type"]);
    console.log("Request Body:", req.body);
    next();
});

// Routes
app.use("/health", healthRoutes);
app.use("/auth", authRoutes);

// Root route
app.get("/", (req, res) => {
    res.status(200).json({
        message: "CareConnect Backend is running successfully!"
    });
});

// Start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Server startup failed:", error.message);
    }
};

startServer();
