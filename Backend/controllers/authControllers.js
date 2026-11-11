
import User from "../models/Users.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import OTP from "../models/OTP.js";
import sendOTP from "../utils/sendOTP.js";
import { randomInt } from "crypto";

// Generate and store OTP
const generateAndSaveOTP = async (email) => {
    const otp = randomInt(100000, 1000000).toString();
    const hashedOTP = await bcrypt.hash(otp, 10);

    await OTP.findOneAndUpdate(
        { email },
        {
            otp: hashedOTP,
            expiresAt: new Date(Date.now() + 5 * 60 * 1000),
            attempts: 0
        },
        {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true
        }
    );

    try {
        await sendOTP(email, otp);
    } catch (error) {
        await OTP.deleteOne({ email });
        throw error;
    }
};

// Register a new user
export const registerUser = async (req, res) => {
    try {
        const {
            fullName,
            email,
            phone,
            password,
            role,
            donorCategory,
            receiverCategory,
            organizationName,
            registrationNumber,
            address,
            city,
            state,
            pincode
        } = req.body;

        if (!fullName || !email || !phone || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required fields"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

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

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters"
            });
        }

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await User.create({
            fullName,
            email: normalizedEmail,
            phone,
            password: hashedPassword,
            role,
            donorCategory: role === "Donor" ? donorCategory : undefined,
            receiverCategory: role === "Receiver" ? receiverCategory : undefined,
            organizationName,
            registrationNumber,
            address,
            city,
            state,
            pincode,
            emailVerified: false
        });

        try {
            await generateAndSaveOTP(normalizedEmail);
        } catch (emailError) {
            await User.deleteOne({ _id: newUser._id });
            console.error("EMAIL ERROR:", emailError);

            return res.status(500).json({
                success: false,
                message: "Unable to send verification email. Please try again."
            });
        }

        return res.status(201).json({
            success: true,
            message: "OTP sent successfully. Please verify your email.",
            email: normalizedEmail
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Verify email OTP
export const verifyOTP = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                message: "Email and OTP are required"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const otpRecord = await OTP.findOne({
            email: normalizedEmail
        });

        if (!otpRecord) {
            return res.status(400).json({
                success: false,
                message: "OTP not found or expired. Please request a new OTP."
            });
        }

        if (otpRecord.expiresAt <= new Date()) {
            await OTP.deleteOne({ email: normalizedEmail });

            return res.status(400).json({
                success: false,
                message: "OTP expired. Please request a new OTP."
            });
        }

        if (otpRecord.attempts >= 5) {
            await OTP.deleteOne({ email: normalizedEmail });

            return res.status(429).json({
                success: false,
                message: "Too many incorrect attempts. Please request a new OTP."
            });
        }

        const isMatch = await bcrypt.compare(
            otp.toString(),
            otpRecord.otp
        );

        if (!isMatch) {
            otpRecord.attempts += 1;
            await otpRecord.save();

            return res.status(400).json({
                success: false,
                message: "Invalid OTP"
            });
        }

        const user = await User.findOne({
            email: normalizedEmail
        });

        if (!user) {
            await OTP.deleteOne({ email: normalizedEmail });

            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        user.emailVerified = true;
        await user.save();

        await OTP.deleteOne({ email: normalizedEmail });

        return res.status(200).json({
            success: true,
            message: "Email verified successfully. Registration completed!"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Resend OTP
export const resendOTP = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const user = await User.findOne({
            email: normalizedEmail,
            emailVerified: false
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Unverified user not found"
            });
        }

        await generateAndSaveOTP(normalizedEmail);

        return res.status(200).json({
            success: true,
            message: "A new OTP has been sent to your email"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to resend OTP. Please try again."
        });
    }
};

// Login an existing user
export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const user = await User.findOne({
            email: normalizedEmail
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Check email verification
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
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Get logged-in user profile
export const getProfile = async (req, res) => {
    try {
        return res.status(200).json({
            success: true,
            message: "Profile fetched successfully",
            user: req.user
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
