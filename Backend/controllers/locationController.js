
import Location from "../models/Location.js";

// GET all Indian states and Union Territories
export const getStates = async (req, res) => {
  try {
    const locations = await Location.find(
      {},
      { stateCode: 1, stateName: 1, type: 1, _id: 0 }
    ).sort({ stateName: 1 });

    const states = locations.map((location) => ({
      stateCode: location.stateCode,
      stateName: location.stateName,
      type: location.type,
      label:
        location.type === "Union Territory"
          ? `${location.stateName} (Union Territory)`
          : location.stateName
    }));

    res.status(200).json({
      success: true,
      count: states.length,
      states
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch states",
      error: error.message
    });
  }
};

// GET districts based on selected state
export const getDistricts = async (req, res) => {
  try {
    const { stateCode } = req.params;

    const location = await Location.findOne({
      stateCode
    });

    if (!location) {
      return res.status(404).json({
        success: false,
        message: "State or Union Territory not found"
      });
    }

    const districts = location.districts
      .map((district) => ({
        districtCode: district.code,
        districtName: district.name
      }))
      .sort((a, b) =>
        a.districtName.localeCompare(b.districtName)
      );

    res.status(200).json({
      success: true,
      stateName: location.stateName,
      count: districts.length,
      districts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch districts",
      error: error.message
    });
  }
};
