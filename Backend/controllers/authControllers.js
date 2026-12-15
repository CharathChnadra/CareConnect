
import User from "../models/Users.js";
import OTP from "../models/OTP.js";
import EmailChangeOTP from "../models/EmailChangeOTP.js";
import sendOTP from "../utils/sendOTP.js";

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import {
  randomInt,
  randomBytes,
  createHash
} from "crypto";

// Configuration
const OTP_EXPIRY = 5 * 60 * 1000;
const VERIFICATION_EXPIRY = 15 * 60 * 1000;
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

const serverError = (res, error) => {
  console.error("Authentication error:", error);
  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again."
  });
};

// Generate and send registration OTP
const generateAndSaveOTP = async (email) => {
  const existing = await OTP.findOne({ email });

  if (
    existing?.lastSentAt &&
    Date.now() - new Date(existing.lastSentAt).getTime() <
      RESEND_COOLDOWN
  ) {
    const remaining = Math.ceil(
      (RESEND_COOLDOWN -
        (Date.now() -
          new Date(existing.lastSentAt).getTime())) /
        1000
    );

    return {
      success: false,
      status: 429,
      message: `Please wait ${remaining} seconds before requesting another OTP.`
    };
  }

  const otp = randomInt(100000, 1000000).toString();
  const hashedOTP = await bcrypt.hash(otp, 10);

  const now = new Date();

  // Atomic conditional update helps prevent concurrent
  // requests from bypassing the resend cooldown.
  const cutoff = new Date(Date.now() - RESEND_COOLDOWN);

  const filter = {
    email,
    $or: [
      { lastSentAt: { $lte: cutoff } },
      { lastSentAt: null },
      { lastSentAt: { $exists: false } }
    ]
  };

  let record = await OTP.findOneAndUpdate(
    filter,
    {
      $set: {
        otp: hashedOTP,
        expiresAt: new Date(Date.now() + OTP_EXPIRY),
        attempts: 0,
        purpose: "registration",
        lastSentAt: now,
        verificationTokenHash: null,
        verificationExpiresAt: null
      }
    },
    { new: true }
  );

  if (!record && !existing) {
    try {
      record = await OTP.create({
        email,
        otp: hashedOTP,
        expiresAt: new Date(Date.now() + OTP_EXPIRY),
        attempts: 0,
        purpose: "registration",
        lastSentAt: now
      });
    } catch (error) {
      if (error.code === 11000) {
        return {
          success: false,
          status: 429,
          message: "An OTP was recently requested. Please wait."
        };
      }
      throw error;
    }
  }

  if (!record) {
    return {
      success: false,
      status: 429,
      message: "Please wait before requesting another OTP."
    };
  }

  try {
    await sendOTP(email, otp);
  } catch (error) {
    await OTP.deleteOne({
      _id: record._id,
      otp: hashedOTP
    });
    throw error;
  }

  return { success: true };
};

// POST /auth/send-registration-otp
export const requestRegistrationOTP = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);

    if (!validEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address"
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    const result = await generateAndSaveOTP(email);

    if (!result.success) {
      return res.status(result.status).json(result);
    }

    return res.status(200).json({
      success: true,
      message: "OTP sent successfully",
      email
    });
  } catch (error) {
    return serverError(res, error);
  }
};

// POST /auth/resend-otp
export const resendOTP = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);

    if (!validEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Valid email is required"
      });
    }

    if (await User.exists({ email })) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    const result = await generateAndSaveOTP(email);

    if (!result.success) {
      return res.status(result.status).json(result);
    }

    return res.status(200).json({
      success: true,
      message: "A new OTP has been sent to your email"
    });
  } catch (error) {
    return serverError(res, error);
  }
};

// POST /auth/verify-otp
export const verifyOTP = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = req.body?.otp;

    if (!validEmail(email) || !/^\d{6}$/.test(String(otp ?? ""))) {
      return res.status(400).json({
        success: false,
        message: "Valid email and six-digit OTP are required"
      });
    }

    const record = await OTP.findOne({ email });

    if (!record) {
      return res.status(400).json({
        success: false,
        message: "OTP not found or expired"
      });
    }

    if (record.verificationTokenHash) {
      return res.status(400).json({
        success: false,
        message: "Email already verified for registration"
      });
    }

    if (record.expiresAt <= new Date()) {
      await OTP.deleteOne({ _id: record._id });
      return res.status(400).json({
        success: false,
        message: "OTP expired. Request a new OTP."
      });
    }

    if (record.attempts >= MAX_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Request a new OTP."
      });
    }

    // Atomically reserve one verification attempt.
    const attemptRecord = await OTP.findOneAndUpdate(
      {
        _id: record._id,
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
      String(otp),
      attemptRecord.otp
    );

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP"
      });
    }

    const verificationToken = randomBytes(32).toString("hex");
    const verificationExpiresAt = new Date(
      Date.now() + VERIFICATION_EXPIRY
    );

    // Extend TTL so the proof remains available
    // after the original OTP expires.
    const verifiedRecord = await OTP.findOneAndUpdate(
      {
        _id: record._id,
        verificationTokenHash: null,
        expiresAt: { $gt: new Date() }
      },
      {
        $set: {
          verificationTokenHash: hashToken(verificationToken),
          verificationExpiresAt,
          expiresAt: verificationExpiresAt
        }
      },
      { new: true }
    );

    if (!verifiedRecord) {
      return res.status(400).json({
        success: false,
        message: "Verification could not be completed. Try again."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Email verified successfully",
      email,
      verificationToken,
      expiresAt: verificationExpiresAt
    });
  } catch (error) {
    return serverError(res, error);
  }
};

// POST /auth/register
export const registerUser = async (req, res) => {
  try {
    const {
      fullName,
      email,
      phone,
      password,
      confirmPassword,
      role,
      donorCategory,
      receiverCategory,
      organizationName,
      registrationNumber,
      address,
      city,
      state,
      pincode,
      verificationToken
    } = req.body || {};

    const normalizedEmail = normalizeEmail(email);

    if (
      !fullName?.trim() ||
      !validEmail(normalizedEmail) ||
      !phone?.trim() ||
      typeof password !== "string" ||
      !role
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields"
      });
    }

    if (password.length < 8) {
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

    if (!["Donor", "Receiver"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role selected"
      });
    }

    if (
      role === "Donor" &&
      !["Individual", "Organization"].includes(donorCategory)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid donor category"
      });
    }

    const receiverCategories = [
      "NGO & Charitable Organization",
      "Orphanage & Child Care Home",
      "Shelter & Rehabilitation Center",
      "Community Kitchen & Food Bank"
    ];

    if (
      role === "Receiver" &&
      !receiverCategories.includes(receiverCategory)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid receiver category"
      });
    }

    if (!verificationToken ||
        !/^[a-f0-9]{64}$/.test(verificationToken)) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before registering"
      });
    }

    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    const tokenHash = hashToken(verificationToken);

    const record = await OTP.findOne({
      email: normalizedEmail,
      verificationTokenHash: tokenHash,
      verificationExpiresAt: { $gt: new Date() },
      expiresAt: { $gt: new Date() }
    });

    if (!record) {
      return res.status(403).json({
        success: false,
        message: "Email verification expired. Please verify again."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Consume the proof atomically before creating the user.
    const consumed = await OTP.findOneAndDelete({
      _id: record._id,
      email: normalizedEmail,
      verificationTokenHash: tokenHash,
      verificationExpiresAt: { $gt: new Date() }
    });

    if (!consumed) {
      return res.status(403).json({
        success: false,
        message: "Verification token already used or expired"
      });
    }

    const newUser = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password: hashedPassword,
      role,
      donorCategory: role === "Donor" ? donorCategory : undefined,
      receiverCategory: role === "Receiver"
        ? receiverCategory
        : undefined,
      organizationName,
      registrationNumber,
      address,
      city,
      state,
      pincode,
      emailVerified: true
    });

    return res.status(201).json({
      success: true,
      message: "Registration completed successfully",
      email: newUser.email
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already registered"
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return serverError(res, error);
  }
};

// POST /auth/login
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = normalizeEmail(email);

    if (!validEmail(normalizedEmail) || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const user = await User.findOne({
      email: normalizedEmail
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before logging in."
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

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
      message: "Login successful",
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return serverError(res, error);
  }
};

// GET /auth/profile
export const getProfile = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      user: req.user
    });
  } catch (error) {
    return serverError(res, error);
  }
};

// Public profile: only deliberately public fields, never email, phone or private address.
export const getPublicProfile = async (req, res) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) return res.status(400).json({ success: false, message: "Invalid profile ID" });
    const user = await User.findById(req.params.id).select("fullName role donorCategory receiverCategory organizationName organizationType organizationWebsite organizationDescription profilePhoto city state verificationStatus createdAt").lean();
    if (!user) return res.status(404).json({ success: false, message: "Profile not found" });
    res.json({ success: true, user });
  } catch (error) { return serverError(res, error); }
};

// Editable fields are explicitly allowlisted to prevent role/verification escalation.
export const updateProfile = async (req, res) => {
  try {
    const allowed = ["fullName", "phone", "address", "city", "state", "pincode", "organizationWebsite", "organizationDescription", "organizationType", "profilePhoto"];
    const changes = {};
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
        if (typeof req.body[key] !== "string") return res.status(400).json({ success: false, message: `Invalid ${key}` });
        changes[key] = req.body[key].trim();
      }
    }
    if (changes.fullName !== undefined && !changes.fullName) return res.status(400).json({ success: false, message: "Name is required" });
    if (changes.phone !== undefined && !/^[+0-9 ()-]{7,20}$/.test(changes.phone)) return res.status(400).json({ success: false, message: "Invalid phone number" });
    if (changes.pincode && !/^[1-9][0-9]{5}$/.test(changes.pincode)) return res.status(400).json({ success: false, message: "Invalid PIN code" });
    if (changes.profilePhoto && (changes.profilePhoto.length > 350000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(changes.profilePhoto))) return res.status(400).json({ success: false, message: "Use a PNG, JPEG or WebP photo under 250 KB" });
    if (changes.organizationWebsite && !/^https?:\/\/[^\s]+$/i.test(changes.organizationWebsite)) return res.status(400).json({ success: false, message: "Organization website must start with https://" });
    const user = await User.findByIdAndUpdate(req.user._id, { $set: changes }, { new: true, runValidators: true }).select("-password");
    res.json({ success: true, message: "Profile updated", user });
  } catch (error) { if (error.name === "ValidationError") return res.status(400).json({ success: false, message: error.message }); return serverError(res, error); }
};

// The account email remains unchanged until the new inbox proves ownership.
export const requestEmailChange = async (req, res) => {
  try {
    const newEmail = normalizeEmail(req.body?.email);
    if (!validEmail(newEmail)) return res.status(400).json({ success: false, message: "Enter a valid email address" });
    if (newEmail === req.user.email) return res.status(400).json({ success: false, message: "This is already your email" });
    if (await User.exists({ email: newEmail })) return res.status(409).json({ success: false, message: "Email already registered" });
    const existing = await EmailChangeOTP.findOne({ userId: req.user._id });
    if (existing && Date.now() - existing.lastSentAt.getTime() < 60000) return res.status(429).json({ success: false, message: "Please wait 60 seconds before requesting another code" });
    const otp = String(randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    await EmailChangeOTP.findOneAndUpdate({ userId: req.user._id }, {
      $set: { newEmail, otpHash, attempts: 0, lastSentAt: new Date(), expiresAt: new Date(Date.now() + 5 * 60000) }
    }, { upsert: true });
    try { await sendOTP(newEmail, otp); }
    catch (err) { await EmailChangeOTP.deleteOne({ userId: req.user._id, otpHash }); throw err; }
    return res.json({ success: true, message: "Verification code sent to the new email address" });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ success: false, message: "Please retry" }); return serverError(res, error); }
};

export const verifyEmailChange = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || "");
    if (!validEmail(email) || !/^\d{6}$/.test(otp)) return res.status(400).json({ success: false, message: "Enter the new email and 6-digit code" });
    const record = await EmailChangeOTP.findOne({ userId: req.user._id, newEmail: email });
    if (!record || record.expiresAt <= new Date()) return res.status(400).json({ success: false, message: "Code expired or not found" });
    if (record.attempts >= 5) return res.status(429).json({ success: false, message: "Too many attempts. Request a new code" });
    const matches = await bcrypt.compare(otp, record.otpHash);
    if (!matches) {
      await EmailChangeOTP.updateOne({ _id: record._id }, { $inc: { attempts: 1 } });
      return res.status(400).json({ success: false, message: "Incorrect verification code" });
    }
    // Consume the code once before applying the change.
    const consumed = await EmailChangeOTP.findOneAndDelete({ _id: record._id, otpHash: record.otpHash, attempts: { $lt: 5 }, expiresAt: { $gt: new Date() } });
    if (!consumed) return res.status(409).json({ success: false, message: "Code already used or expired" });
    if (await User.exists({ email })) return res.status(409).json({ success: false, message: "Email already registered" });
    const user = await User.findByIdAndUpdate(req.user._id, { $set: { email, emailVerified: true } }, { new: true, runValidators: true }).select("-password");
    return res.json({ success: true, message: "Email updated successfully", user });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ success: false, message: "Email already registered" }); return serverError(res, error); }
};
