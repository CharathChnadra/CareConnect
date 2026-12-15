
import sendEmail from "../config/email.js";

const sendOTP = async (email, otp, purpose = "registration") => {
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!senderEmail) {
    throw new Error("BREVO_SENDER_EMAIL is missing in .env");
  }

  const isPasswordReset = purpose === "password-reset";

  const subject = isPasswordReset
    ? "CareConnect - Password Reset OTP"
    : "CareConnect - Email Verification OTP";

  const heading = isPasswordReset
    ? "Reset Your CareConnect Password"
    : "Welcome to CareConnect!";

  const description = isPasswordReset
    ? "Use this OTP to reset your account password:"
    : "Your email verification OTP is:";

  const emailData = {
    sender: {
      name: process.env.BREVO_SENDER_NAME || "CareConnect",
      email: senderEmail
    },
    to: [{ email }],
    subject,
    htmlContent: `
      <div style="font-family:Arial,sans-serif;padding:20px">
        <h2>${heading}</h2>
        <p>${description}</p>
        <h1 style="color:#237c58;letter-spacing:6px">
          ${otp}
        </h1>
        <p>This OTP is valid for 5 minutes.</p>
        <p>Do not share this OTP with anyone.</p>
        ${
          isPasswordReset
            ? "<p>If you did not request a password reset, you can ignore this email.</p>"
            : ""
        }
        <p>Regards,<br>CareConnect Team</p>
      </div>
    `
  };

  return await sendEmail(emailData);
};

export default sendOTP;
