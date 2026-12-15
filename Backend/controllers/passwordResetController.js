
import User from "../models/Users.js";
import OTP from "../models/OTP.js";
import sendOTP from "../utils/sendOTP.js";
import bcrypt from "bcrypt";
import { randomInt, randomBytes, createHash } from "crypto";

const OTP_EXPIRY = 5 * 60 * 1000;
const RESET_TOKEN_EXPIRY = 15 * 60 * 1000;
const RESEND_COOLDOWN = 60 * 1000;
const MAX_ATTEMPTS = 5;

const normalizeEmail = (email) =>
  typeof email === "string"
    ? email.trim().toLowerCase()
    : "";

const validEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");

const genericResponse = {
  success: true,
  message: "If this email is registered, a password reset OTP will be sent."
};

const serverError = (res, error) => {
  console.error("Password reset error:", error);
  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again."
  });
};

// POST /auth/forgot-password
export const forgotPassword = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);

    if (!validEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address"
      });
    }

    const user = await User.findOne({ email });

    // Avoid revealing whether an account exists.
    if (!user || !user.emailVerified) {
      return res.status(200).json(genericResponse);
    }

    const existing = await OTP.findOne({ email });

    if (
      existing?.lastSentAt &&
      Date.now() - new Date(existing.lastSentAt).getTime() <
        RESEND_COOLDOWN
    ) {
      return res.status(200).json(genericResponse);
    }

    // An OTP for another purpose must not be overwritten.
    if (
      existing &&
      existing.purpose !== "password-reset" &&
      existing.expiresAt > new Date()
    ) {
      return res.status(200).json(genericResponse);
    }

    const otp = randomInt(100000, 1000000).toString();
    const hashedOTP = await bcrypt.hash(otp, 10);
    const now = new Date();

    const record = await OTP.findOneAndUpdate(
      {
        email,
        $or: [
          { lastSentAt: { $lte: new Date(Date.now() - RESEND_COOLDOWN) } },
          { lastSentAt: null },
          { lastSentAt: { $exists: false } }
        ]
      },
      {
        $set: {
          otp: hashedOTP,
          purpose: "password-reset",
          expiresAt: new Date(Date.now() + OTP_EXPIRY),
          attempts: 0,
          lastSentAt: now,
          verificationTokenHash: null,
          verificationExpiresAt: null
        }
      },
      { new: true }
    );

    let savedRecord = record;

    if (!savedRecord && !existing) {
      try {
        savedRecord = await OTP.create({
          email,
          otp: hashedOTP,
          purpose: "password-reset",
          expiresAt: new Date(Date.now() + OTP_EXPIRY),
          attempts: 0,
          lastSentAt: now
        });
      } catch (error) {
        if (error.code === 11000) {
          return res.status(200).json(genericResponse);
        }
        throw error;
      }
    }

    if (!savedRecord) {
      return res.status(200).json(genericResponse);
    }

    try {
      await sendOTP(email, otp, "password-reset");
    } catch (error) {
      await OTP.deleteOne({
        _id: savedRecord._id,
        otp: hashedOTP
      });
      throw error;
    }

    return res.status(200).json(genericResponse);
  } catch (error) {
    return serverError(res, error);
  }
};

// POST /auth/verify-reset-otp
export const verifyResetOTP = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp ?? "");

    if (!validEmail(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Valid email and six-digit OTP are required"
      });
    }

    const record = await OTP.findOne({
      email,
      purpose: "password-reset"
    });

    if (!record || record.expiresAt <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "OTP not found or expired"
      });
    }

    if (record.verificationTokenHash) {
      return res.status(400).json({
        success: false,
        message: "OTP already verified"
      });
    }

    if (record.attempts >= MAX_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Request a new OTP."
      });
    }

    const attemptRecord = await OTP.findOneAndUpdate(
      {
        _id: record._id,
        purpose: "password-reset",
        attempts: { $lt: MAX_ATTEMPTS },
        verificationTokenHash: null,
        expiresAt: { $gt: new Date() }
      },
      { $inc: { attempts: 1 } },
      { new: true }
    );

    if (!attemptRecord) {
      return res.status(429).json({
        success: false,
        message: "OTP unavailable or too many attempts"
      });
    }

    const isMatch = await bcrypt.compare(
      otp,
      attemptRecord.otp
    );

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP"
      });
    }

    const resetToken = randomBytes(32).toString("hex");
    const resetExpiresAt = new Date(
      Date.now() + RESET_TOKEN_EXPIRY
    );

    const verifiedRecord = await OTP.findOneAndUpdate(
      {
        _id: record._id,
        purpose: "password-reset",
        verificationTokenHash: null,
        expiresAt: { $gt: new Date() }
      },
      {
        $set: {
          verificationTokenHash: hashToken(resetToken),
          verificationExpiresAt: resetExpiresAt,
          expiresAt: resetExpiresAt
        }
      },
      { new: true }
    );

    if (!verifiedRecord) {
      return res.status(400).json({
        success: false,
        message: "Verification could not be completed"
      });
    }

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully",
      resetToken,
      expiresAt: resetExpiresAt
    });
  } catch (error) {
    return serverError(res, error);
  }
};

// POST /auth/reset-password
export const resetPassword = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const { resetToken, password, confirmPassword } =
      req.body || {};

    if (
      !validEmail(email) ||
      typeof resetToken !== "string" ||
      !/^[a-f0-9]{64}$/.test(resetToken)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid password reset request"
      });
    }

    if (
      typeof password !== "string" ||
      password.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters"
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match"
      });
    }

    const tokenHash = hashToken(resetToken);

    // Consume the reset token atomically.
    const record = await OTP.findOneAndDelete({
      email,
      purpose: "password-reset",
      verificationTokenHash: tokenHash,
      verificationExpiresAt: { $gt: new Date() },
      expiresAt: { $gt: new Date() }
    });

    if (!record) {
      return res.status(400).json({
        success: false,
        message: "Reset token expired or already used"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const updatedUser = await User.findOneAndUpdate(
      { email, emailVerified: true },
      { $set: { password: hashedPassword } },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(400).json({
        success: false,
        message: "Unable to reset password"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please login."
    });
  } catch (error) {
    return serverError(res, error);
  }
};
