import React from "react";
import "../styles/Profile.css";

export function getInitials(name = "") {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map(word => word[0].toLocaleUpperCase()).join("") || "?";
}

export default function ProfileAvatar({ name, photo, size = 108 }) {
  return <div className="cc-profile-avatar" style={{ width: size, height: size }} aria-label={`Profile avatar for ${name || "user"}`}>
    {photo ? <img src={photo} alt={name ? `${name}'s profile` : "Profile"} /> : <span aria-hidden="true">{getInitials(name)}</span>}
  </div>;
}
