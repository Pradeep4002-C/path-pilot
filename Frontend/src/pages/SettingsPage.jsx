import PropTypes from "prop-types";
import { Check, Moon, SlidersHorizontal, Sun, UserRound } from "lucide-react";
import { ButtonLink } from "../public-site/Primitives.jsx";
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
      <Panel title="Profile" description="View account details or change your photo.">
        <div className="pp-row"><Avatar person={user || undefined} /><ButtonLink to="/profile" variant="secondary"><UserRound size={17} aria-hidden="true" /> Open profile</ButtonLink></div>
      </Panel>
    </div>
    <p className="pp-settings-note pp-muted">Password, privacy and notification preferences are currently unavailable.</p>
  </Page>;
}
SettingsPage.propTypes = { theme: PropTypes.string.isRequired, chooseTheme: PropTypes.func.isRequired };
