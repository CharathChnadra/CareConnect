const itemFields = (quantityLabel, unit, subcategoryLabel, hint, condition = true, expiry = false) => ({
  kind: "Goods", quantityLabel, unit, subcategoryLabel, hint, condition, expiry
});

export const CATEGORY_FIELDS = {
  "Food & Groceries": itemFields("Number of Meals / Packs", "Packs", "Food / Grocery Details", "Describe the food or groceries, portions and preferred collection time.", false, true),
  "Clothing": itemFields("Number of Clothing Items", "Pieces", "Clothing Details (size / age group)", "Include clothing sizes, age group and seasonal requirements."),
  "Education": itemFields("Number of Books / Supplies", "Items", "Books / Subject / Supplies", "Include book titles, subjects, class level or stationery requirements."),
  "Medical & Healthcare": itemFields("Quantity of Medical Supplies", "Units", "Medical Item / Supply Name", "Describe the medical supplies, packaging and relevant expiry information.", false, true),
  "Electronics": itemFields("Number of Devices", "Devices", "Device / Model / Accessories", "Include the device model, working condition and available accessories."),
  "Household Essentials": itemFields("Number of Household Items", "Items", "Household Item Details", "Describe the household items, dimensions and condition."),
  "Financial Assistance": { kind: "Money", subcategoryLabel: "Purpose of Assistance", hint: "Describe the purpose and enter the amount in INR." },
  "Services & Volunteering": { kind: "Service", subcategoryLabel: "Skill / Service Details", hint: "Describe the skill, service and preferred schedule, then choose the service mode." },
  "Animal Welfare": itemFields("Quantity of Animal Supplies", "Units", "Animal / Feed / Supply Details", "Describe the animal supplies, feed or shelter essentials needed.", false, true),
  "Other Donations": itemFields("Number of Items", "Items", "Item Details", "Describe the items and any special requirements.")
};

export const CATEGORIES = Object.keys(CATEGORY_FIELDS);
export const fieldsForCategory = category => CATEGORY_FIELDS[category] || CATEGORY_FIELDS["Other Donations"];
