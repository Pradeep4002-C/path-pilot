import PropTypes from "prop-types";
import { Moon, Sun, UserRound } from "lucide-react";
import { ButtonLink } from "../public-site/Primitives.jsx";
import { Page, PageHeading, Panel } from "../workspace/WorkspaceUi.jsx";

export default function SettingsPage({ theme, chooseTheme }) {
  return <Page>
    <PageHeading label="Account" title="Settings">Choose how PathPilot looks and access your profile.</PageHeading>
    <div className="pp-work-grid">
      <Panel title="Appearance" description="Your theme applies to the workspace and public pages in this browser.">
        <div className="pp-theme-options" role="group" aria-label="Color theme">
          {[[Moon, "dark", "Dark", "Low-light canvas"], [Sun, "light", "Light", "Bright canvas"]].map(([Icon, value, title, description]) =>
            <button type="button" key={value} className="pp-theme-option" aria-pressed={theme === value} onClick={() => chooseTheme(value)}>
              <Icon size={21} aria-hidden="true" /><strong>{title}</strong><span className="pp-muted">{description}</span>
            </button>)}
        </div>
      </Panel>
      <Panel title="Profile" description="View account details or change your photo.">
        <ButtonLink to="/profile" variant="secondary"><UserRound size={17} aria-hidden="true" /> Open profile</ButtonLink>
      </Panel>
    </div>
    <p className="pp-settings-note pp-muted">Password, privacy and notification preferences are currently unavailable.</p>
  </Page>;
}
SettingsPage.propTypes = { theme: PropTypes.string.isRequired, chooseTheme: PropTypes.func.isRequired };
