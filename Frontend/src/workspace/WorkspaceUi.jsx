import { useEffect, useId, useRef } from "react";
import PropTypes from "prop-types";
import { LoaderCircle, X } from "lucide-react";
import { Button, Container, IconButton } from "../public-site/Primitives.jsx";

export function Page({ children, className = "" }) {
  return <Container className={`pp-work-page ${className}`}>{children}</Container>;
}
Page.propTypes = { children: PropTypes.node, className: PropTypes.string };

export function PageHeading({ label, title, children, actions, className = "", icon: Icon }) {
  return <header className={`pp-work-heading ${className}`}>
    <div>{label && <p className="pp-overline">{Icon && <Icon size={17} aria-hidden="true" />}{label}</p>}<h1>{title}</h1>
      {children && <p className="pp-work-description">{children}</p>}
    </div>
    {actions && <div className="pp-work-actions">{actions}</div>}
  </header>;
}
PageHeading.propTypes = { title: PropTypes.string.isRequired, label: PropTypes.string, children: PropTypes.node, actions: PropTypes.node, className: PropTypes.string, icon: PropTypes.elementType };

export function Panel({ title, description, actions, children, className = "", ...props }) {
  return <section className={`pp-work-panel ${className}`} {...props}>
    {(title || actions) && <header className="pp-panel-heading">
      <div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>{actions}
    </header>}
    {children}
  </section>;
}
Panel.propTypes = { title: PropTypes.string, description: PropTypes.string, actions: PropTypes.node, children: PropTypes.node, className: PropTypes.string };

export function Badge({ children, tone = "neutral" }) {
  return <span className={`pp-badge pp-badge--${tone}`}>{children}</span>;
}
Badge.propTypes = { children: PropTypes.node, tone: PropTypes.oneOf(["neutral", "accent", "success", "warning", "error"]) };

export function Progress({ value = 0, label = "Progress" }) {
  const percent = Math.round(Math.max(0, Math.min(100, Number(value) || 0)));
  return <div className="pp-progress-meter">
    <progress className="pp-progress" max={100} value={percent} aria-label={label}>{percent}%</progress>
    <span className="pp-progress-fill" aria-hidden="true" style={{ "--pp-progress-fraction": percent / 100 }} />
  </div>;
}
Progress.propTypes = { value: PropTypes.number, label: PropTypes.string };

export function EmptyState({ icon: Icon, title, children, action, as: Title = "h2" }) {
  return <div className="pp-empty">
    {Icon && <span className="pp-feature-icon"><Icon size={20} aria-hidden="true" /></span>}
    <Title>{title}</Title>{children && <p>{children}</p>}{action}
  </div>;
}
EmptyState.propTypes = { icon: PropTypes.elementType, title: PropTypes.string.isRequired, children: PropTypes.node, action: PropTypes.node, as: PropTypes.elementType };

export function LoadingState({ children = "Loading workspace…" }) {
  return <div className="pp-work-loading" role="status"><LoaderCircle className="pp-spinner" size={19} aria-hidden="true" /><span>{children}</span></div>;
}
LoadingState.propTypes = { children: PropTypes.node };

export function SelectField({ label, children, ...props }) {
  const id = useId();
  return <div className="pp-field"><label htmlFor={id}>{label}</label><select {...props} id={id} className="pp-input pp-select">{children}</select></div>;
}
SelectField.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };

export function TextArea({ label, children, id, ...props }) {
  const generated = useId();
  const field = id || generated;
  return <div className="pp-field"><label htmlFor={field}>{label}</label>
    <textarea {...props} id={field} className="pp-input pp-textarea" />{children}
  </div>;
}
TextArea.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node, id: PropTypes.string };

export function Dialog({ open, title, children, onDismiss, busy = false, className = "", icon: Icon, description, initialFocus, keepMounted = false }) {
  const node = useRef(null);
  const label = useId();
  useEffect(() => {
    const dialog = node.current;
    if (open && !dialog.open) {
      dialog.showModal();
      if (initialFocus) dialog.querySelector(initialFocus)?.focus({ preventScroll: true });
    }
    if (!open && dialog.open) dialog.close();
  }, [open, initialFocus]);
  return <dialog ref={node} className={`pp-dialog ${className}`} aria-labelledby={label}
    aria-describedby={description ? `${label}-description` : undefined} onCancel={(event) => {
    event.preventDefault();
    if (!busy) onDismiss();
  }}>
    {(open || keepMounted) && <div className="pp-dialog-inner">
      <header className="pp-dialog-heading">
        {Icon && <span className="pp-dialog-icon"><Icon size={23} aria-hidden="true" /></span>}
        <div><h2 id={label}>{title}</h2>{description && <p id={`${label}-description`}>{description}</p>}</div>
        <IconButton aria-label="Close dialog" disabled={busy} onClick={onDismiss}><X size={19} aria-hidden="true" /></IconButton>
      </header>
      {children}
    </div>}
  </dialog>;
}
Dialog.propTypes = { open: PropTypes.bool.isRequired, title: PropTypes.string.isRequired, children: PropTypes.node,
  onDismiss: PropTypes.func.isRequired, busy: PropTypes.bool, className: PropTypes.string, icon: PropTypes.elementType,
  description: PropTypes.string, initialFocus: PropTypes.string, keepMounted: PropTypes.bool };

export function ConfirmDialog({ open, title, children, onDismiss, onConfirm, busy, label = "Delete" }) {
  return <Dialog open={open} title={title} onDismiss={onDismiss} busy={busy}>
    <div className="pp-muted pp-wrap">{children}</div>
    <div className="pp-dialog-actions"><Button onClick={onDismiss} variant="secondary" disabled={busy}>Cancel</Button>
      <Button className="pp-danger-button" onClick={onConfirm} disabled={busy}>{label}</Button></div>
  </Dialog>;
}
ConfirmDialog.propTypes = {
  open: PropTypes.bool.isRequired, title: PropTypes.string.isRequired, children: PropTypes.node,
  onDismiss: PropTypes.func.isRequired, onConfirm: PropTypes.func.isRequired, busy: PropTypes.bool, label: PropTypes.string,
};
