
import mongoose from "mongoose";

export const DONATION_CATEGORIES = [
  "Food & Groceries",
  "Clothing",
  "Education",
  "Medical & Healthcare",
  "Electronics",
  "Household Essentials",
  "Financial Assistance",
  "Services & Volunteering",
  "Animal Welfare",
  "Other Donations",
];

const donationSchema = new mongoose.Schema(
  {
    // Donor information
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Basic donation details
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    category: {
      type: String,
      enum: DONATION_CATEGORIES,
      required: true,
      index: true,
    },

    subcategory: {
      type: String,
      trim: true,
      maxlength: 100,
    },

    donationType: {
      type: String,
      enum: ["Goods", "Money", "Service"],
      required: true,
    },

    // Goods details
    quantity: {
      type: Number,
      min: 1,
      validate: {
        validator: (value) =>
          value == null || Number.isInteger(value),
        message: "Quantity must be a whole number",
      },
    },

    unit: {
      type: String,
      trim: true,
      maxlength: 40,
    },

    condition: {
      type: String,
      enum: [
        "New",
        "Like New",
        "Used",
        "Not Applicable",
      ],
      default: "Not Applicable",
    },

    // Monetary donations
    amount: {
      type: Number,
      min: 0.01,
    },

    currency: {
      type: String,
      enum: ["INR"],
      default: "INR",
    },

    // Service and volunteering details
    serviceDetails: {
      durationHours: {
        type: Number,
        min: 0.5,
      },

      mode: {
        type: String,
        enum: ["Online", "In Person", "Hybrid"],
      },
    },

    // Perishable goods
    isPerishable: {
      type: Boolean,
      default: false,
    },

    itemExpiresAt: {
      type: Date,
      default: null,
    },

    listingExpiresAt: {
      type: Date,
      default: null,
    },

    // Detailed donation location
    location: {
      address: {
        type: String,
        trim: true,
        maxlength: 300,
      },

      city: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      locality: {
        type: String,
        trim: true,
        maxlength: 150,
      },

      district: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      state: {
        type: String,
        trim: true,
        maxlength: 100,
      },

      pincode: {
        type: String,
        trim: true,
        validate: {
          validator: (value) =>
            !value || /^[1-9][0-9]{5}$/.test(value),
          message: "Enter a valid 6-digit Indian PIN code",
        },
      },
    },

    // Pickup / delivery availability
    fulfillmentMethod: {
      type: String,
      enum: ["Pickup", "Delivery", "Both"],
      default: "Pickup",
    },

    // Donation status
    status: {
      type: String,
      enum: [
        "Available",
        "Reserved",
        "Completed",
        "Cancelled",
        "Expired",
      ],
      default: "Available",
      index: true,
    },

    // Receiver information
    acceptedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    acceptedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Validate donation-specific fields
donationSchema.pre("validate", function () {
  const now = new Date();

  // Goods must have a quantity
  if (this.donationType === "Goods") {
    if (this.quantity == null) {
      this.invalidate(
        "quantity",
        "Quantity is required for goods donations"
      );
    }
  }

  // Money must have an amount
  if (this.donationType === "Money") {
    if (this.amount == null) {
      this.invalidate(
        "amount",
        "Amount is required for monetary donations"
      );
    }
  }

  // Services must have a mode
  if (this.donationType === "Service") {
    if (!this.serviceDetails?.mode) {
      this.invalidate(
        "serviceDetails.mode",
        "Service mode is required"
      );
    }
  }

  // Only goods can be marked perishable
  if (
    this.isPerishable &&
    this.donationType !== "Goods"
  ) {
    this.invalidate(
      "isPerishable",
      "Only goods can be marked as perishable"
    );
  }

  // Perishable goods require an expiry date
  if (this.isPerishable && !this.itemExpiresAt) {
    this.invalidate(
      "itemExpiresAt",
      "Expiration date is required for perishable items"
    );
  }

  // Validate new donation expiry dates
  if (this.isNew) {
    if (this.itemExpiresAt && this.itemExpiresAt <= now) {
      this.invalidate(
        "itemExpiresAt",
        "Item expiration must be in the future"
      );
    }

    if (
      this.listingExpiresAt &&
      this.listingExpiresAt <= now
    ) {
      this.invalidate(
        "listingExpiresAt",
        "Listing expiration must be in the future"
      );
    }
  }

  // Listing cannot outlast the donated item
  if (
    this.itemExpiresAt &&
    this.listingExpiresAt &&
    this.listingExpiresAt > this.itemExpiresAt
  ) {
    this.invalidate(
      "listingExpiresAt",
      "Listing deadline cannot exceed item expiration"
    );
  }

  // Require location for physical donations
  const needsPhysicalLocation =
    this.donationType === "Goods" ||
    (this.donationType === "Service" &&
      this.serviceDetails?.mode !== "Online");

  if (needsPhysicalLocation && this.isNew) {
    const requiredFields = [
      "state",
      "district",
      "city",
      "locality",
      "address",
      "pincode",
    ];

    for (const field of requiredFields) {
      if (!this.location?.[field]?.trim()) {
        this.invalidate(
          `location.${field}`,
          `${field} is required for physical donations`
        );
      }
    }
  }
});

// Index for faster donation searches
donationSchema.index({
  status: 1,
  category: 1,
  createdAt: -1,
});

donationSchema.index({
  "location.state": 1,
  "location.district": 1,
});

const Donation = mongoose.model(
  "Donation",
  donationSchema
);

export default Donation;
