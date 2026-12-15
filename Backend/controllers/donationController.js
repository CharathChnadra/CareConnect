
import mongoose from "mongoose";
import Donation from "../models/Donation.js";
import User from "../models/Users.js";
import { sendAcceptanceEmail, sendCancellationEmail } from "../utils/sendAcceptanceEmail.js";
import { kindForCategory } from "../utils/donationCategory.js";

// Common response helpers
const fail = (res, status, message) =>
  res.status(status).json({
    success: false,
    message,
  });

const getUserId = (req) =>
  req.user?.id || req.user?._id;

const isValidId = (id) =>
  mongoose.isValidObjectId(id);

// Hide private address details from public listings
const publicDonation = (donation) => {
  const data = donation.toObject
    ? donation.toObject()
    : { ...donation };

  if (data.location) {
    data.location = {
      state: data.location.state,
      district: data.location.district,
      city: data.location.city,
      locality: data.location.locality,
    };
  }

  return data;
};

// Only list donations that have not expired
const validListing = (now) => ({
  $and: [
    {
      $or: [
        { listingExpiresAt: null },
        { listingExpiresAt: { $gt: now } },
      ],
    },
    {
      $or: [
        { itemExpiresAt: null },
        { itemExpiresAt: { $gt: now } },
      ],
    },
  ],
});

// Match donations whose listing or item deadline has passed
const expiredListing = (now) => ({
  $or: [
    {
      listingExpiresAt: {
        $ne: null,
        $lte: now,
      },
    },
    {
      itemExpiresAt: {
        $ne: null,
        $lte: now,
      },
    },
  ],
});

// Synchronize expired available donations in MongoDB.
//
// Only Available donations are updated.
// Reserved, Completed, Cancelled, and already Expired
// donations are left unchanged.
//
// This operation is safe to call from multiple requests.
const syncExpiredDonations = async () => {
  const now = new Date();

  await Donation.updateMany(
    {
      status: "Available",
      ...expiredListing(now),
    },
    {
      $set: {
        status: "Expired",
      },
    }
  );
};

// POST /donations
export const createDonation = async (req, res) => {
  try {
    if (req.user?.role !== "Donor") {
      return fail(
        res,
        403,
        "Only donors can create donations"
      );
    }

    const {
      title,
      description,
      category,
      subcategory,
      quantity,
      unit,
      amount,
      condition,
      serviceDetails,
      isPerishable,
      itemExpiresAt,
      listingExpiresAt,
      location,
      fulfillmentMethod,
    } = req.body || {};

    const donationType = kindForCategory(category);

    if (
      typeof title !== "string" || !title.trim() ||
      typeof description !== "string" || !description.trim() ||
      !donationType
    ) {
      return fail(
        res,
        400,
        "Title, description and a valid category are required"
      );
    }

    if (
      donationType === "Goods" &&
      quantity == null
    ) {
      return fail(
        res,
        400,
        "Quantity is required for goods"
      );
    }

    if (
      donationType === "Money" &&
      amount == null
    ) {
      return fail(
        res,
        400,
        "Amount is required for money donations"
      );
    }

    if (donationType === "Money" && (
      !["number", "string"].includes(typeof amount) ||
      !Number.isFinite(Number(amount)) || Number(amount) < 0.01
    )) {
      return fail(res, 400, "Enter an amount of at least ₹0.01");
    }

    if (
      donationType === "Service" &&
      !serviceDetails?.mode
    ) {
      return fail(
        res,
        400,
        "Service mode is required"
      );
    }

    if (
      isPerishable &&
      donationType !== "Goods"
    ) {
      return fail(
        res,
        400,
        "Only goods can be perishable"
      );
    }

    if (
      isPerishable &&
      !itemExpiresAt
    ) {
      return fail(
        res,
        400,
        "Item expiry date is required"
      );
    }

    const now = new Date();

    if (
      itemExpiresAt &&
      (
        !Number.isFinite(Date.parse(itemExpiresAt)) ||
        new Date(itemExpiresAt) <= now
      )
    ) {
      return fail(
        res,
        400,
        "Item expiry must be a valid future date"
      );
    }

    if (
      listingExpiresAt &&
      (
        !Number.isFinite(Date.parse(listingExpiresAt)) ||
        new Date(listingExpiresAt) <= now
      )
    ) {
      return fail(
        res,
        400,
        "Listing expiry must be a valid future date"
      );
    }

    if (
      itemExpiresAt &&
      listingExpiresAt &&
      new Date(listingExpiresAt) >
        new Date(itemExpiresAt)
    ) {
      return fail(
        res,
        400,
        "Listing deadline cannot exceed item expiry"
      );
    }

    const physicalDonation =
      donationType === "Goods" ||
      (
        donationType === "Service" &&
        serviceDetails?.mode !== "Online"
      );

    if (physicalDonation) {
      const requiredLocationFields = [
        "state",
        "district",
        "city",
        "locality",
        "address",
        "pincode",
      ];

      for (const field of requiredLocationFields) {
        if (
          typeof location?.[field] !== "string" ||
          !location[field].trim()
        ) {
          return fail(
            res,
            400,
            `${field} is required`
          );
        }
      }

      if (
        !/^[1-9][0-9]{5}$/.test(
          location.pincode.trim()
        )
      ) {
        return fail(
          res,
          400,
          "Enter a valid 6-digit PIN code"
        );
      }
    }

    const donationData = {
      donor: getUserId(req),
      title: title.trim(),
      description: description.trim(),
      category,
      subcategory,
      donationType,
      listingExpiresAt:
        listingExpiresAt || null,
    };

    if (donationType === "Goods") {
      donationData.quantity = quantity;
      donationData.unit = unit;
      donationData.condition =
        condition || "Not Applicable";
      donationData.isPerishable =
        Boolean(isPerishable);
      donationData.itemExpiresAt =
        itemExpiresAt || null;
      donationData.location = location;
      donationData.fulfillmentMethod =
        fulfillmentMethod || "Pickup";
    }

    if (donationType === "Money") {
      donationData.amount = amount;
      donationData.currency = "INR";
    }

    if (donationType === "Service") {
      donationData.serviceDetails =
        serviceDetails;

      if (serviceDetails.mode !== "Online") {
        donationData.location = location;
        donationData.fulfillmentMethod =
          fulfillmentMethod || "Pickup";
      }
    }

    const donation = await Donation.create(
      donationData
    );

    return res.status(201).json({
      success: true,
      message: "Donation created successfully",
      donation,
    });
  } catch (error) {
    console.error(
      "Create donation error:",
      error
    );

    if (error.name === "ValidationError") {
      const message = Object.values(
        error.errors
      )
        .map((item) => item.message)
        .join(", ");

      return fail(res, 400, message);
    }

    if (error.name === "CastError") {
      return fail(
        res,
        400,
        "Invalid donation data"
      );
    }

    return fail(
      res,
      500,
      "Failed to create donation"
    );
  }
};

// GET /donations
export const getAvailableDonations = async (
  req,
  res
) => {
  try {
    await syncExpiredDonations();

    const now = new Date();

    const donations = await Donation.find({
      status: "Available",
      ...validListing(now),
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({
      success: true,
      donations: donations.map(publicDonation),
    });
  } catch (error) {
    console.error(
      "Fetch donations error:",
      error
    );

    return fail(
      res,
      500,
      "Failed to fetch donations"
    );
  }
};

// GET /donations/my
export const getMyDonations = async (
  req,
  res
) => {
  try {
    if (req.user?.role !== "Donor") {
      return fail(
        res,
        403,
        "Only donors can view their donations"
      );
    }

    // Update expired available donations before
    // returning the donor's donation history.
    await syncExpiredDonations();

    const donations = await Donation.find({
      donor: getUserId(req),
    }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      donations,
    });
  } catch (error) {
    console.error(
      "My donations error:",
      error
    );

    return fail(
      res,
      500,
      "Failed to fetch your donations"
    );
  }
};

// GET /donations/accepted
export const getAcceptedDonations = async (
  req,
  res
) => {
  try {
    if (req.user?.role !== "Receiver") {
      return fail(
        res,
        403,
        "Only receivers can view accepted donations"
      );
    }

    const donations = await Donation.find({
      acceptedBy: getUserId(req),
    }).sort({ acceptedAt: -1 });

    return res.json({
      success: true,
      donations,
    });
  } catch (error) {
    console.error(
      "Accepted donations error:",
      error
    );

    return fail(
      res,
      500,
      "Failed to fetch accepted donations"
    );
  }
};

// PATCH /donations/:id/accept
export const acceptDonation = async (
  req,
  res
) => {
  try {
    if (req.user?.role !== "Receiver") {
      return fail(
        res,
        403,
        "Only receivers can accept donations"
      );
    }

    if (!isValidId(req.params.id)) {
      return fail(
        res,
        400,
        "Invalid donation ID"
      );
    }

    // Keep expired status synchronized before
    // attempting a reservation.
    await syncExpiredDonations();

    const now = new Date();

    // Atomic update prevents multiple receivers
    // from reserving the same donation.
    const donation =
      await Donation.findOneAndUpdate(
        {
          _id: req.params.id,
          status: "Available",
          acceptedBy: null,
          ...validListing(now),
        },
        {
          $set: {
            status: "Reserved",
            acceptedBy: getUserId(req),
            acceptedAt: now,
          },
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!donation) {
      return fail(
        res,
        409,
        "Donation unavailable, expired or already reserved"
      );
    }

    void User.findById(donation.donor).select("email fullName organizationName").lean()
      .then(donor => donor?.email && sendAcceptanceEmail({ recipient: donor.email,
        recipientName: donor.organizationName || donor.fullName,
        actorName: req.user.organizationName || req.user.fullName || "a receiver", title: donation.title, type: "donation" }))
      .catch(error => console.error("Donation notification lookup failed:", error.message));

    return res.json({
      success: true,
      message: "Donation reserved successfully",
      donation,
    });
  } catch (error) {
    console.error(
      "Accept donation error:",
      error
    );

    return fail(
      res,
      500,
      "Failed to accept donation"
    );
  }
};

// PATCH /donations/:id/cancel
export const cancelDonation = async (
  req,
  res
) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(
        res,
        400,
        "Invalid donation ID"
      );
    }

    const now = new Date();
    let donation;

    if (req.user?.role === "Receiver") {
      const cutoff = new Date(
        now.getTime() - 2 * 60 * 60 * 1000
      );

      // A receiver can cancel only their own
      // reservation within two hours.
      //
      // A cancelled reservation becomes Available
      // only if the listing is still valid.
      donation =
        await Donation.findOneAndUpdate(
          {
            _id: req.params.id,
            acceptedBy: getUserId(req),
            status: "Reserved",
            acceptedAt: {
              $gte: cutoff,
              $lte: now,
            },
          },
          [
            {
              $set: {
                status: {
                  $cond: [
                    {
                      $and: [
                        {
                          $or: [
                            {
                              $eq: [
                                "$listingExpiresAt",
                                null,
                              ],
                            },
                            {
                              $gt: [
                                "$listingExpiresAt",
                                now,
                              ],
                            },
                          ],
                        },
                        {
                          $or: [
                            {
                              $eq: [
                                "$itemExpiresAt",
                                null,
                              ],
                            },
                            {
                              $gt: [
                                "$itemExpiresAt",
                                now,
                              ],
                            },
                          ],
                        },
                      ],
                    },
                    "Available",
                    "Expired",
                  ],
                },
                acceptedBy: null,
                acceptedAt: null,
              },
            },
          ],
          {
            new: true,
          }
        );

      if (!donation) {
        return fail(
          res,
          409,
          "Reservation not found or two-hour cancellation window expired"
        );
      }

      // Inform the donor only after the reservation has been released.
      void User.findById(donation.donor).select("email fullName organizationName").lean()
        .then(donor => donor?.email && sendCancellationEmail({ recipient: donor.email,
          recipientName: donor.organizationName || donor.fullName,
          actorName: req.user.organizationName || req.user.fullName || "The receiver",
          title: donation.title, type: "donation" }))
        .catch(error => console.error("Donation cancellation notification lookup failed:", error.message));

      return res.json({
        success: true,
        message: "Reservation cancelled successfully",
        donation: publicDonation(donation),
      });
    }

    if (req.user?.role === "Donor") {
      // Synchronize expiry before donor cancellation.
      await syncExpiredDonations();

      donation =
        await Donation.findOneAndUpdate(
          {
            _id: req.params.id,
            donor: getUserId(req),
            status: "Available",
          },
          {
            $set: {
              status: "Cancelled",
            },
          },
          {
            new: true,
            runValidators: true,
          }
        );

      if (!donation) {
        return fail(
          res,
          409,
          "Only your available donations can be cancelled"
        );
      }

      return res.json({
        success: true,
        message: "Donation cancelled successfully",
        donation,
      });
    }

    return fail(
      res,
      403,
      "Not authorized"
    );
  } catch (error) {
    console.error(
      "Cancel donation error:",
      error
    );

    return fail(
      res,
      500,
      "Failed to cancel donation"
    );
  }
};

// PATCH /donations/:id/complete
export const completeDonation = async (
  req,
  res
) => {
  try {
    if (req.user?.role !== "Donor") {
      return fail(
        res,
        403,
        "Only donors can complete donations"
      );
    }

    if (!isValidId(req.params.id)) {
      return fail(
        res,
        400,
        "Invalid donation ID"
      );
    }

    // Reserved donations remain eligible for
    // completion by their owner.
    const donation =
      await Donation.findOneAndUpdate(
        {
          _id: req.params.id,
          donor: getUserId(req),
          status: "Reserved",
        },
        {
          $set: {
            status: "Completed",
            completedAt: new Date(),
          },
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!donation) {
      return fail(
        res,
        409,
        "No eligible reserved donation found"
      );
    }

    return res.json({
      success: true,
      message: "Donation completed successfully",
      donation,
    });
  } catch (error) {
    console.error(
      "Complete donation error:",
      error
    );

    return fail(
      res,
      500,
      "Failed to complete donation"
    );
  }
};

// GET /donations/:id
export const getDonationById = async (
  req,
  res
) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return fail(
        res,
        400,
        "Invalid donation ID"
      );
    }

    // Ensure the donation's stored status is
    // current before returning its details.
    await syncExpiredDonations();

    const donation = await Donation.findById(
      id
    ).lean();

    if (!donation) {
      return fail(
        res,
        404,
        "Donation not found"
      );
    }

    const userId = String(
      getUserId(req)
    );

    const isDonor =
      String(donation.donor) === userId;

    const isAcceptedReceiver =
      donation.acceptedBy &&
      String(donation.acceptedBy) === userId;

    // Only the donor or receiver who accepted
    // the donation can view the full address.
    const result = { ...donation };

    result.donorContact = await User.findById(donation.donor)
      .select("fullName organizationName phone email").lean();
    if (donation.acceptedBy && (isDonor || isAcceptedReceiver)) {
      result.receiverContact = await User.findById(donation.acceptedBy)
        .select("fullName organizationName phone email").lean();
    }

    if (!isDonor && !isAcceptedReceiver) {
      if (result.location) {
        result.location = {
          state: result.location.state,
          district: result.location.district,
          city: result.location.city,
          locality: result.location.locality,
        };
      }
    }

    return res.status(200).json({
      success: true,
      donation: result,
    });
  } catch (error) {
    console.error(
      "Get donation details error:",
      error
    );

    return fail(
      res,
      500,
      "Unable to fetch donation details"
    );
  }
};
