import { useState } from "react";
import { AlertCircle, CircleCheck, Eye, EyeOff, LoaderCircle } from "lucide-react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";

export function Brand() {
  return <Link className="pp-brand" to="/" aria-label="PathPilot home">
    <img src="/pathpilot.svg" width="34" height="34" alt="" />
    <span>Path<span className="pp-brand-accent">Pilot</span></span>
  </Link>;
}

export function Container({ as: Element = "div", className = "", children, ...props }) {
  return <Element {...props} className={`pp-container ${className}`}>{children}</Element>;
}
Container.propTypes = { as: PropTypes.elementType, className: PropTypes.string, children: PropTypes.node };

const variants = ["primary", "secondary", "quiet"];

export function ButtonLink({ to, variant = "primary", className = "", children, ...props }) {
  return <Link {...props} to={to} className={`pp-button pp-button--${variant} ${className}`}>{children}</Link>;
}
ButtonLink.propTypes = {
  to: PropTypes.string.isRequired,
  variant: PropTypes.oneOf(variants),
  className: PropTypes.string,
  children: PropTypes.node,
};

export function Button({ variant = "primary", className = "", children, type = "button", ...props }) {
  return <button {...props} type={type} className={`pp-button pp-button--${variant} ${className}`}>{children}</button>;
}
Button.propTypes = {
  variant: PropTypes.oneOf(variants), type: PropTypes.string,
  className: PropTypes.string, children: PropTypes.node,
};

export function IconButton({ children, className = "", ...props }) {
  return <button {...props} type="button" className={`pp-icon-button ${className}`}>{children}</button>;
}
IconButton.propTypes = { children: PropTypes.node, className: PropTypes.string };

export function SectionHeading({ label, title, children, id }) {
  return <div className="pp-section-heading">
    {label && <p className="pp-overline">{label}</p>}
    <h2 id={id}>{title}</h2>
    {children && <p className="pp-section-description">{children}</p>}
  </div>;
}
SectionHeading.propTypes = {
  label: PropTypes.string, title: PropTypes.string.isRequired, children: PropTypes.node, id: PropTypes.string,
};

export function Feedback({ children, tone = "error" }) {
  if (!children) return null;
  const Icon = tone === "success" ? CircleCheck : AlertCircle;
  return <div className={`pp-feedback pp-feedback--${tone}`} role={tone === "error" ? "alert" : "status"}>
    <Icon size={17} aria-hidden="true" /><span>{children}</span>
  </div>;
}
Feedback.propTypes = { children: PropTypes.node, tone: PropTypes.oneOf(["error", "notice", "success"]) };

export function LoadingLabel({ children }) {
  return <><LoaderCircle size={17} aria-hidden="true" className="pp-spinner" /><span>{children}</span></>;
}
LoadingLabel.propTypes = { children: PropTypes.node };

export function TextField({ id, label, hint, error, accessory, ...props }) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return <div className="pp-field">
    <label htmlFor={id}>{label}</label>
    <div className={`pp-input-wrap${accessory ? " pp-input-wrap--accessory" : ""}`}>
      <input
        {...props} className="pp-input" id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      {accessory}
    </div>
    {hint && <p className="pp-hint" id={`${id}-hint`}>{hint}</p>}
    {error && <p className="pp-field-error" id={`${id}-error`}>{error}</p>}
  </div>;
}
TextField.propTypes = {
  id: PropTypes.string.isRequired, label: PropTypes.string.isRequired,
  hint: PropTypes.string, error: PropTypes.string, accessory: PropTypes.node,
};

export function PasswordField({ id, label, ...props }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return <TextField
    {...props} id={id} label={label} type={visible ? "text" : "password"}
    accessory={
      <IconButton
        className="pp-password-toggle"
        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        aria-controls={id}
        onClick={() => setVisible((current) => !current)}
      >
        <Icon size={17} aria-hidden="true" />
      </IconButton>
    }
  />;
}
PasswordField.propTypes = { id: PropTypes.string.isRequired, label: PropTypes.string.isRequired };
