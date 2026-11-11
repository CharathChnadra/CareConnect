import express from "express";
import mongoose from "mongoose";

const router = express.Router();

router.get("/", (req, res) => {
    const isConnected = mongoose.connection.readyState === 1;

    res.status(isConnected ? 200 : 503).json({
        success: isConnected,
        project: "CareConnect",
        server: "Running",
        database: isConnected ? "Connected" : "Disconnected"
    });
});

export default router;