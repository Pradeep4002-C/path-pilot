import PropTypes from "prop-types";
import { Link } from "react-router-dom";

export const supportEmail = "pathpilot.contact@gmail.com";

export function AgeBandField({ value, onChange, disabled = false }) {
  return <div className="pp-field">
    <label htmlFor="account-age-band">Your age group</label>
    <select className="pp-input" id="account-age-band" name="ageBand" value={value}
      onChange={(event) => onChange(event.target.value)} disabled={disabled}>
      <option value="">Select your age group</option>
      <option value="under13">Under 13</option>
      <option value="teen">13–17</option>
      <option value="adult">18 or older</option>
    </select>
    <p className="pp-hint">Public learning resources and examples are open to all ages. An age group is enough; we do not ask for your date of birth.</p>
  </div>;
}
AgeBandField.propTypes = { value: PropTypes.string.isRequired, onChange: PropTypes.func.isRequired, disabled: PropTypes.bool };

export function PolicyAcceptance({ checked, onChange, disabled, error }) {
  return <div className="pp-policy">
    <div>
      <input id="account-policy" name="acceptedPolicies" type="checkbox" required checked={checked}
        onChange={(event) => onChange(event.target.checked)} disabled={disabled} aria-invalid={error ? true : undefined}
        aria-describedby={error ? "account-policy-error" : undefined} />
      <label htmlFor="account-policy">I have read the <Link to="/privacy" target="_blank" rel="noopener noreferrer">Privacy Notice</Link> and agree to the <Link to="/terms" target="_blank" rel="noopener noreferrer">Terms of Use</Link>.</label>
    </div>
    {error && <p className="pp-field-error" id="account-policy-error">{error}</p>}
  </div>;
}
PolicyAcceptance.propTypes = { checked: PropTypes.bool.isRequired, onChange: PropTypes.func.isRequired, disabled: PropTypes.bool, error: PropTypes.string };

export function PublicAlternatives() {
  return <div className="pp-stack pp-policy">
    <p><Link to="/goalsdemo">Explore goal tracking</Link> · <Link to="/resume-demo">Resume examples</Link> · <Link to="/interviews">Interview preparation</Link></p>
    <p>For guardian questions or help with an account, contact <a href={"mailto:" + supportEmail}>{supportEmail}</a>.</p>
  </div>;
}
