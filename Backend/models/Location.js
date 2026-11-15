
import mongoose from "mongoose";

const districtSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      trim: true
    },

    name: {
      type: String,
      required: true,
      trim: true
    }
  },
  { _id: false }
);

const locationSchema = new mongoose.Schema(
  {
    stateCode: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    stateName: {
      type: String,
      required: true,
      trim: true
    },

    type: {
      type: String,
      enum: ["State", "Union Territory"],
      required: true
    },

    districts: {
      type: [districtSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

locationSchema.index({ stateName: 1 });

const Location = mongoose.model(
  "Location",
  locationSchema
);

export default Location;
