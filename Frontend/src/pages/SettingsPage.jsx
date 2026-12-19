import PropTypes from "prop-types";
import { Check, Moon, SlidersHorizontal, Sun, UserRound } from "lucide-react";
import { ButtonLink } from "../public-site/Primitives.jsx";
import { Link } from "react-router-dom";
import { supportEmail } from "../public-site/EligibilityControls.jsx";
import { Page, PageHeading, Panel } from "../workspace/WorkspaceUi.jsx";
import Avatar from "../components/Avatar.jsx";
import { useAuthStore } from "../store/useAuthStore.js";

export default function SettingsPage({ theme, chooseTheme }) {
  const user = useAuthStore((state) => state.authUser);
  return <Page className="pp-settings-page">
    <PageHeading className="pp-feature-heading pp-tone-teal" icon={SlidersHorizontal} label="Account" title="Settings">Choose how PathPilot looks and access your profile.</PageHeading>
    <div className="pp-work-grid">
      <Panel title="Appearance" description="Your theme applies to the workspace and public pages in this browser.">
        <div className="pp-theme-options" role="group" aria-label="Color theme">
          {[[Moon, "dark", "Dark", "Low-light canvas"], [Sun, "light", "Light", "Bright canvas"]].map(([Icon, value, title, description]) =>
            <button type="button" key={value} className="pp-theme-option" data-preview-theme={value} aria-pressed={theme === value} onClick={() => chooseTheme(value)}>
              <span aria-hidden="true" className="pp-theme-swatch"><i /><span><i /><i /></span></span>
              <span className="pp-theme-option-title"><Icon size={19} aria-hidden="true" /><strong>{title}</strong>{theme === value && <Check size={16} aria-hidden="true" />}</span><span className="pp-muted">{description}</span>
            </button>)}
        </div>
      </Panel>
      <Panel title="Profile" description="View your account details and available photo controls.">
        <div className="pp-row"><Avatar person={user || undefined} /><ButtonLink to="/profile" variant="secondary"><UserRound size={17} aria-hidden="true" /> Open profile</ButtonLink></div>
      </Panel>
    </div>
    <Panel title="Privacy and account support" className="pp-work-copy"><p><Link to="/privacy">Privacy notice</Link> · <Link to="/terms">Terms of use</Link></p><p><Link to="/privacy#requests">Request access, correction or deletion</Link> · <Link to="/terms#reporting">Report abuse</Link></p><p>Contact <a href={"mailto:" + supportEmail}>{supportEmail}</a> for help with guardian consent or account eligibility.</p></Panel>
  </Page>;
}
SettingsPage.propTypes = { theme: PropTypes.string.isRequired, chooseTheme: PropTypes.func.isRequired };
