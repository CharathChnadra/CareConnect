
import mongoose from "mongoose";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "csv-parse/sync";

import Location from "../models/Location.js";

// Get current folder path
const __dirname = path.dirname(
  fileURLToPath(import.meta.url)
);

// Load environment variables from Backend/.env
dotenv.config({
  path: path.resolve(__dirname, "../.env")
});

// Read CSV files from Backend/data
const readCSV = (filename) => {
  const filePath = path.join(
    __dirname,
    "../data",
    filename
  );

  const content = fs.readFileSync(filePath, "utf8");

  return parse(content, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    trim: true
  });
};

// Import states and districts
const seedLocations = async () => {
  try {
    // Check MongoDB URI
    if (!process.env.MONGO_URI) {
      throw new Error(
        "MONGO_URI missing from Backend/.env"
      );
    }

    // Read datasets
    const states = readCSV("lgd-states.csv");
    const districts = readCSV("lgd-districts.csv");

    // Validate state count
    if (states.length !== 36) {
      throw new Error(
        `Expected 36 states/UTs, got ${states.length}`
      );
    }

    // Create a map to group districts by state
    const byState = new Map(
      states.map((state) => [state.stateCode, []])
    );

    const seenDistrictCodes = new Set();

    // Group districts under their states
    for (const district of districts) {
      const {
        stateCode,
        districtCode,
        districtName
      } = district;

      if (!byState.has(stateCode)) {
        throw new Error(
          `Unknown state code: ${stateCode}`
        );
      }

      if (
        !districtCode ||
        !districtName ||
        seenDistrictCodes.has(districtCode)
      ) {
        throw new Error(
          `Missing or duplicate district data: ${districtCode}`
        );
      }

      seenDistrictCodes.add(districtCode);

      byState.get(stateCode).push({
        code: districtCode,
        name: districtName
      });
    }

    // Prepare MongoDB documents
    const locations = states.map((state) => {
      const stateDistricts =
        byState.get(state.stateCode);

      if (!stateDistricts.length) {
        throw new Error(
          `No districts found for ${state.stateName}`
        );
      }

      return {
        stateCode: state.stateCode,
        stateName: state.stateName,
        type: state.type,
        districts: stateDistricts.sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      };
    });

    // Check duplicate state codes
    const uniqueStateCodes = new Set(
      locations.map((location) => location.stateCode)
    );

    if (uniqueStateCodes.size !== 36) {
      throw new Error("Duplicate state codes found");
    }

    console.log(
      `Validated ${locations.length} states/UTs and ${districts.length} districts`
    );

    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB Atlas connected successfully");

    // Insert or update each state
    for (const location of locations) {
      await Location.updateOne(
        { stateCode: location.stateCode },
        { $set: location },
        { upsert: true }
      );
    }

    console.log("Location import completed successfully!");
    console.log("Total states/UTs:", locations.length);
    console.log("Total districts:", districts.length);

  } catch (error) {
    console.error(
      "Location import failed:",
      error.message
    );

    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
};

seedLocations();
