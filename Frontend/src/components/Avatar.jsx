import { useState } from "react";
import PropTypes from "prop-types";
import { avatarInitials, avatarPhoto } from "../lib/avatar.js";

function AvatarContent({ src, name }) {
  const [failed, setFailed] = useState(false);
  return src && !failed
    ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    : <span>{avatarInitials(name)}</span>;
}

AvatarContent.propTypes = { src: PropTypes.string.isRequired, name: PropTypes.string };

export default function Avatar({ person, preview, label, size = "default" }) {
  const src = preview || avatarPhoto(person?.profilePic);
  return <span className={`pp-work-avatar pp-work-avatar--${size}`}
    role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <AvatarContent key={src} src={src} name={person?.fullName} />
  </span>;
}

Avatar.propTypes = {
  person: PropTypes.shape({ fullName: PropTypes.string, profilePic: PropTypes.string }),
  preview: PropTypes.string,
  label: PropTypes.string,
  size: PropTypes.oneOf(["small", "default", "large"]),
};
