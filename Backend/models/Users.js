
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        
        emailVerified: {
            type: Boolean,
            default: false
        },

        phone: {
            type: String,
            required: true,
            trim: true
        },

        password: {
            type: String,
            required: true,
            minlength: 8
        },

        role: {
            type: String,
            required: true,
            enum: ["Donor", "Receiver"]
        },

        // For donors
        donorCategory: {
            type: String,
            enum: ["Individual", "Organization"],
            required: function () {
                return this.role === "Donor";
            }
        },

        // For receivers
        receiverCategory: {
            type: String,
            enum: [
                "NGO & Charitable Organization",
                "Orphanage & Child Care Home",
                "Shelter & Rehabilitation Center",
                "Community Kitchen & Food Bank"
            ],
            required: function () {
                return this.role === "Receiver";
            }
        },

        organizationName: {
            type: String,
            trim: true
        },

        registrationNumber: {
            type: String,
            trim: true
        },

        address: {
            type: String,
            trim: true
        },

        city: {
            type: String,
            trim: true
        },

        state: {
            type: String,
            trim: true
        },

        pincode: {
            type: String,
            trim: true
        },

        verificationStatus: {
            type: String,
            enum: ["Not Required", "Pending", "Approved", "Rejected"],
            default: "Not Required"
        }
    },
    {
        timestamps: true
    }
);

const User = mongoose.model("User", userSchema);

export default User;
