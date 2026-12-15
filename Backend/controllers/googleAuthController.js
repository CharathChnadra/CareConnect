
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import User from "../models/Users.js";

const googleClient = new OAuth2Client();

export const googleLogin = async (req, res) => {
  try {
    const { credential } = req.body || {};

    if (!credential || typeof credential !== "string") {
      return res.status(400).json({
        success: false,
        message: "Google credential is required"
      });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({
        success: false,
        message: "Google login is not configured"
      });
    }

    // Verify the Google ID token on the server.
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();

    if (
      !payload?.sub ||
      !payload?.email ||
      payload.email_verified !== true
    ) {
      return res.status(401).json({
        success: false,
        message: "Google account verification failed"
      });
    }

    const email = payload.email.trim().toLowerCase();

    // Google Login is only for existing CareConnect users.
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(403).json({
        success: false,
        message: "No CareConnect account found. Please register first."
      });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before logging in."
      });
    }

    if (!["Donor", "Receiver"].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: "Invalid CareConnect account role"
      });
    }

    // Match the JWT structure of your existing loginUser.
    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      success: true,
      message: "Google login successful",
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    // Invalid Google tokens must not produce a server error.
    if (
      error.message?.includes("Wrong recipient") ||
      error.message?.includes("Token used too late") ||
      error.message?.includes("No pem found") ||
      error.message?.includes("Invalid token") ||
      error.message?.includes("JWT")
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired Google credential"
      });
    }

    console.error("Google login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Google login failed. Please try again."
    });
  }
};
