import mongoose from "mongoose";
import DonationRequest from "../models/DonationRequest.js";
import User from "../models/Users.js";
import { sendAcceptanceEmail, sendCancellationEmail } from "../utils/sendAcceptanceEmail.js";
import { kindForCategory } from "../utils/donationCategory.js";

// List and action responses include display names; detail responses add contacts.
const people = [
  { path: "receiver", select: "fullName organizationName" },
  { path: "acceptedBy", select: "fullName organizationName" }
];
const fail = (res, status, message) => res.status(status).json({ success: false, message });
const handleError = (res, error) => {
  if (error.name === "ValidationError") {
    return fail(res, 400, Object.values(error.errors).map(item => item.message).join(" "));
  }
  if (error.name === "CastError") return fail(res, 400, "Invalid request data.");
  console.error("Donation request operation failed:", error.message);
  return fail(res, 500, "Unable to process donation requests. Please try again.");
};
const isId = id => typeof id === "string" && mongoose.isObjectIdOrHexString(id);

export const getRequestById = async (req, res) => {
  if (!isId(req.params.id)) return fail(res, 400, "Invalid request ID.");
  try {
    const request = await DonationRequest.findById(req.params.id).lean();
    if (!request) return fail(res, 404, "Request not found.");
    const userId = String(req.user._id);
    const owner = String(request.receiver) === userId;
    const acceptingDonor = request.acceptedBy && String(request.acceptedBy) === userId;
    const canBrowse = req.user.role === "Donor" && request.status === "Pending";
    if (!owner && !acceptingDonor && !canBrowse) {
      return fail(res, 403, "You cannot view this request.");
    }
    // Contact details belong on an authorized detail page, not in list responses.
    await DonationRequest.populate(request, [
      { path: "receiver", select: "fullName organizationName phone email" },
      { path: "acceptedBy", select: "fullName organizationName phone email" }
    ]);
    return res.json({ success: true, request });
  } catch (error) { return handleError(res, error); }
};

export const createRequest = async (req, res) => {
  if (req.user.role !== "Receiver") return fail(res, 403, "Only receivers can create requests.");
  try {
    const body = req.body || {};
    const data = { receiver: req.user._id };
    for (const field of ["title", "description", "category"]) {
      if (typeof body[field] !== "string" || !body[field].trim()) {
        return fail(res, 400, "Title, description and category are required.");
      }
      data[field] = body[field].trim();
    }
    data.donationType = kindForCategory(data.category);
    if (!data.donationType) return fail(res, 400, "Select a valid category.");
    const number = value => (typeof value === "number" || (typeof value === "string" && value.trim()))
      && Number.isFinite(Number(value));
    if (data.donationType === "Goods") {
      if (!number(body.quantity) || !Number.isInteger(Number(body.quantity)) || Number(body.quantity) < 1) {
        return fail(res, 400, "Enter a positive whole-number quantity.");
      }
      data.quantity = Number(body.quantity);
      if (body.unit != null && typeof body.unit !== "string") return fail(res, 400, "Invalid unit.");
      data.unit = body.unit?.trim() || "Pieces";
    } else if (data.donationType === "Money") {
      if (!number(body.amount) || Number(body.amount) < 0.01) return fail(res, 400, "Enter an amount of at least ₹0.01.");
      data.amount = Number(body.amount);
    } else if (data.donationType === "Service") {
      data.serviceMode = body.serviceMode;
    }
    const physical = data.donationType === "Goods" || (data.donationType === "Service" && data.serviceMode !== "Online");
    if (physical) {
      data.location = {};
      for (const field of ["city", "state", "pincode"]) {
        if (typeof body.location?.[field] !== "string" || !body.location[field].trim()) {
          return fail(res, 400, "Complete the city, state and PIN code for this request.");
        }
        data.location[field] = body.location[field].trim();
      }
    }
    const request = await DonationRequest.create(data);
    await request.populate(people);
    return res.status(201).json({ success: true, message: "Request posted. Donors can now see it.", request });
  } catch (error) { return handleError(res, error); }
};

export const getMyRequests = async (req, res) => {
  if (req.user.role !== "Receiver") return fail(res, 403, "Only receivers can view their request history.");
  try {
    const requests = await DonationRequest.find({ receiver: req.user._id }).sort({ createdAt: -1 }).populate(people).lean();
    return res.json({ success: true, requests });
  } catch (error) { return handleError(res, error); }
};

export const getDonorRequests = async (req, res) => {
  if (req.user.role !== "Donor") return fail(res, 403, "Only donors can browse receiver requests.");
  try {
    const requests = await DonationRequest.find({ $or: [{ status: "Pending" }, { acceptedBy: req.user._id }] })
      .sort({ createdAt: -1 }).populate(people).lean();
    return res.json({ success: true, requests });
  } catch (error) { return handleError(res, error); }
};

export const acceptRequest = async (req, res) => {
  if (req.user.role !== "Donor") return fail(res, 403, "Only donors can accept receiver requests.");
  if (!isId(req.params.id)) return fail(res, 400, "Invalid request ID.");
  try {
    // A single conditional update ensures competing donors cannot both accept.
    const request = await DonationRequest.findOneAndUpdate(
      { _id: req.params.id, status: "Pending", acceptedBy: null },
      { $set: { status: "Accepted", acceptedBy: req.user._id, acceptedAt: new Date() } },
      { new: true, runValidators: true }
    ).populate(people);
    if (!request) return fail(res, 409, "Request is no longer pending. Refresh the list.");
    void User.findById(request.receiver?._id || request.receiver).select("email fullName organizationName").lean()
      .then(receiver => receiver?.email && sendAcceptanceEmail({ recipient: receiver.email,
        recipientName: receiver.organizationName || receiver.fullName,
        actorName: req.user.organizationName || req.user.fullName || "a donor", title: request.title, type: "request" }))
      .catch(error => console.error("Request notification lookup failed:", error.message));
    return res.json({ success: true, message: "Request accepted. Coordinate fulfilment with the receiver.", request });
  } catch (error) { return handleError(res, error); }
};

export const cancelRequest = async (req, res) => {
  if (!isId(req.params.id)) return fail(res, 400, "Invalid request ID.");
  try {
    const now = new Date();
    const cutoff = new Date(now.getTime() - 2 * 60 * 60 * 1000);

    if (req.user.role === "Donor") {
      // Only the accepting donor may withdraw, within two hours of acceptance.
      const request = await DonationRequest.findOneAndUpdate(
        { _id: req.params.id, acceptedBy: req.user._id, status: "Accepted",
          acceptedAt: { $gte: cutoff, $lte: now } },
        { $set: { status: "Pending", acceptedBy: null, acceptedAt: null } },
        { new: true, runValidators: true }
      ).populate(people);
      if (!request) return fail(res, 409, "Accepted request not found or two-hour cancellation window expired.");
      void User.findById(request.receiver?._id || request.receiver).select("email fullName organizationName").lean()
        .then(receiver => receiver?.email && sendCancellationEmail({ recipient: receiver.email,
          recipientName: receiver.organizationName || receiver.fullName,
          actorName: req.user.organizationName || req.user.fullName || "The donor",
          title: request.title, type: "request" }))
        .catch(error => console.error("Request cancellation notification lookup failed:", error.message));
      return res.json({ success: true, message: "Acceptance cancelled. Request is pending again.", request });
    }

    if (req.user.role !== "Receiver") return fail(res, 403, "Not authorized to cancel this request.");
    const request = await DonationRequest.findOneAndUpdate(
      { _id: req.params.id, receiver: req.user._id, status: { $in: ["Pending", "Accepted"] } },
      { $set: { status: "Cancelled" } }, { new: true, runValidators: true }
    ).populate(people);
    if (!request) return fail(res, 409, "Request cannot be cancelled or does not belong to you.");
    return res.json({ success: true, message: "Request cancelled.", request });
  } catch (error) { return handleError(res, error); }
};

export const completeRequest = async (req, res) => {
  if (req.user.role !== "Donor") return fail(res, 403, "Only the accepting donor can complete a request.");
  if (!isId(req.params.id)) return fail(res, 400, "Invalid request ID.");
  try {
    const request = await DonationRequest.findOneAndUpdate(
      { _id: req.params.id, acceptedBy: req.user._id, status: "Accepted" },
      { $set: { status: "Completed", completedAt: new Date() } }, { new: true, runValidators: true }
    ).populate(people);
    if (!request) return fail(res, 409, "Only your accepted requests can be completed.");
    return res.json({ success: true, message: "Request marked completed.", request });
  } catch (error) { return handleError(res, error); }
};
