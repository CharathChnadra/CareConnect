
import "dotenv/config";

const sendEmail = async (emailData) => {
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey) {
    throw new Error("BREVO_API_KEY is missing in .env");
  }

  const response = await fetch(
    "https://api.brevo.com/v3/smtp/email",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify(emailData),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      `Brevo email failed (${response.status}): ${
        result.message || "Unknown error"
      }`
    );
  }

  return result;
};

export default sendEmail;
