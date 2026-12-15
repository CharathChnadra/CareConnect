import "dotenv/config";

import app from "./app.js";
import connectDB from "./config/db.js";

// Read port from environment variables
const PORT = process.env.PORT || 5000;

// Initialize database and start the server
const startServer = async () => {
    try {
        // Connect to MongoDB
        await connectDB();

        // Start accepting HTTP requests
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();