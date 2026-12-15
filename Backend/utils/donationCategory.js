import { DONATION_CATEGORIES } from "../models/Donation.js";

// Existing records keep their stored type; new submissions derive it from category.
export const kindForCategory = category => {
  if (!DONATION_CATEGORIES.includes(category)) return null;
  if (category === "Financial Assistance") return "Money";
  if (category === "Services & Volunteering") return "Service";
  return "Goods";
};
