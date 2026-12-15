import sendEmail from "../config/email.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

// Notifications must never cause an already successful acceptance to fail.
export const sendAcceptanceEmail = async ({ recipient, recipientName, actorName, title, type }) => {
  if (!recipient) return;
  const isRequest = type === "request";
  const subject = isRequest ? "CareConnect - Your request was accepted" : "CareConnect - Your donation was accepted";
  const message = isRequest
    ? `Your request "${title}" was accepted by donor ${actorName}.`
    : `Your donation "${title}" was accepted by receiver ${actorName}.`;
  try {
    await sendEmail({
      sender: { name: process.env.BREVO_SENDER_NAME || "CareConnect", email: process.env.BREVO_SENDER_EMAIL },
      to: [{ email: recipient }],
      subject,
      htmlContent: `<div style="font-family:Arial,sans-serif;padding:24px"><h2>CareConnect Update</h2><p>Hello ${escapeHtml(recipientName || "Member")},</p><p>${escapeHtml(message)}</p><p>Log in to CareConnect to view the details and coordinate next steps.</p><p>Regards,<br>CareConnect Team</p></div>`
    });
  } catch (error) { console.error("Acceptance notification email failed:", error.message); }
};

// Send cancellation notifications only after the database update succeeds.
export const sendCancellationEmail = async ({ recipient, recipientName, actorName, title, type }) => {
  if (!recipient) return;
  const isRequest = type === "request";
  const subject = isRequest
    ? "CareConnect - Request acceptance cancelled"
    : "CareConnect - Donation reservation cancelled";
  const message = isRequest
    ? `${actorName} cancelled their acceptance of your request "${title}". Your request is available for other donors again.`
    : `${actorName} cancelled their reservation of your donation "${title}". Check CareConnect for the donation's current availability.`;
  try {
    await sendEmail({
      sender: { name: process.env.BREVO_SENDER_NAME || "CareConnect", email: process.env.BREVO_SENDER_EMAIL },
      to: [{ email: recipient }],
      subject,
      htmlContent: `<div style="font-family:Arial,sans-serif;padding:24px"><h2>CareConnect Update</h2><p>Hello ${escapeHtml(recipientName || "Member")},</p><p>${escapeHtml(message)}</p><p>Log in to CareConnect to view the latest status.</p><p>Regards,<br>CareConnect Team</p></div>`
    });
  } catch (error) { console.error("Cancellation notification email failed:", error.message); }
};
