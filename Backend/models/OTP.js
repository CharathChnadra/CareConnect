
import mongoose from "mongoose";

const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    otp: {
      type: String,
      required: true
    },

    expiresAt: {
      type: Date,
      required: true,
      expires: 0
    },

    attempts: {
      type: Number,
      default: 0
    },

    purpose: {
      type: String,
      enum: ["registration", "password-reset"],
      default: "registration"
    },

    lastSentAt: {
      type: Date,
      default: null
    },

    verificationTokenHash: {
      type: String,
      default: null
    },

    verificationExpiresAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

const OTP = mongoose.model("OTP", otpSchema);

export default OTP;
