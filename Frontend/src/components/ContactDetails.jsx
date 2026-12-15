import { Phone } from "lucide-react";

export default function ContactDetails({ title, contact }) {
  const phone = String(contact?.phone || "").trim();
  const digits = phone.replace(/\D/g, "");
  const dial = digits ? `${phone.startsWith("+") ? "+" : ""}${digits}` : "";
  return (
    <section className="action-card" style={{ marginBottom: 24 }}>
      <Phone size={28} />
      <h3>{title}</h3>
      {contact ? <>
        <p><strong>Name:</strong> {contact.fullName || "Not provided"}</p>
        {contact.organizationName && <p><strong>Organization:</strong> {contact.organizationName}</p>}
        <p><strong>Phone:</strong> {dial ? <a href={`tel:${dial}`}>{phone}</a> : "Not provided"}</p>
        <p><strong>Email:</strong> {contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : "Not provided"}</p>
      </> : <p>Contact details are unavailable for this account.</p>}
    </section>
  );
}
