import { useEffect, useRef, useState } from "react";
import { Activity, BriefcaseBusiness, ChevronDown, ClipboardList, FileText, LayoutDashboard, LogOut, Menu, MessageSquare, Moon, Settings, Sun, UserRound, UsersRound, Video, X } from "lucide-react";
import PropTypes from "prop-types";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore.js";
import { Brand, IconButton } from "../public-site/Primitives.jsx";

const groups = [
  { title: "Workspace", links: [["/user", "Dashboard", LayoutDashboard], ["/readiness", "Readiness analytics", Activity], ["/goals", "Goals", ClipboardList], ["/resume", "Resume Studio", FileText], ["/community", "Community", MessageSquare]] },
  { title: "Preparation", links: [["/interviews", "Interview preparation", UsersRound], ["/placements", "Placement examples", BriefcaseBusiness], ["/applications", "Application tracker", ClipboardList], ["/videocall", "Video calls", Video]] },
  { title: "Account", links: [["/profile", "Profile", UserRound], ["/settings", "Settings", Settings]] },
];

function Navigation({ onNavigate }) {
  return <nav className="pp-work-nav" aria-label="Workspace navigation">
    {groups.map(({ title, links }) => <div className="pp-work-nav-group" key={title}>
      <p>{title}</p>
      {links.map(([path, name, Icon]) => <NavLink key={path} to={path} end onClick={onNavigate}><Icon size={18} aria-hidden="true" /><span>{name}</span></NavLink>)}
    </div>)}
  </nav>;
}
Navigation.propTypes = { onNavigate: PropTypes.func };

export default function WorkspaceShell({ title, theme, onToggleTheme, children }) {
  const user = useAuthStore((state) => state.authUser);
  const logout = useAuthStore((state) => state.logout);
  const signingOut = useAuthStore((state) => state.isLoggingOut);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const drawer = useRef(null);
  const account = useRef(null);
  const accountButton = useRef(null);

  useEffect(() => {
    setDrawerOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    const modal = drawer.current;
    if (drawerOpen && !modal.open) modal.showModal();
    if (!drawerOpen && modal.open) modal.close();
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const query = matchMedia("(min-width: 64rem)");
    const closeOnDesktop = (event) => { if (event.matches) setDrawerOpen(false); };
    query.addEventListener("change", closeOnDesktop);
    return () => query.removeEventListener("change", closeOnDesktop);
  }, [drawerOpen]);

  const ThemeIcon = theme === "dark" ? Sun : Moon;
  async function signOut() {
    if (await logout()) navigate("/login", { replace: true });
  }

  return <div className="pp-workspace-shell">
    <aside className="pp-sidebar"><Brand /><Navigation /><Link to="/" className="pp-sidebar-home">Public site</Link></aside>
    <div className="pp-workspace-body">
      <header className="pp-work-topbar">
        <div className="pp-work-topbar-title">
          <IconButton className="pp-work-mobile-trigger" aria-label="Navigation menu" aria-expanded={drawerOpen} aria-controls="workspace-drawer" onClick={() => setDrawerOpen(true)}><Menu size={21} aria-hidden="true" /></IconButton>
          <span>{title}</span>
        </div>
        <div className="pp-work-topbar-actions">
          <IconButton aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={onToggleTheme}><ThemeIcon size={18} aria-hidden="true" /></IconButton>
          <div className="pp-work-account" ref={account}
            onBlur={(event) => { if (!account.current?.contains(event.relatedTarget)) setAccountOpen(false); }}
            onKeyDown={(event) => { if (event.key === "Escape") { setAccountOpen(false); accountButton.current?.focus(); } }}>
            <button ref={accountButton} type="button" className="pp-work-account-trigger" aria-label="Account menu" aria-expanded={accountOpen} aria-controls="workspace-account-menu" onClick={() => setAccountOpen(!accountOpen)}>
              {user.profilePic ? <img className="pp-work-avatar" src={user.profilePic} alt="" /> : <span className="pp-work-avatar">{user.fullName?.slice(0, 1).toUpperCase() || "P"}</span>}
              <span className="pp-work-account-name">{user.fullName}</span><ChevronDown size={15} aria-hidden="true" />
            </button>
            {accountOpen && <div className="pp-work-account-menu" id="workspace-account-menu">
              <div className="pp-account-identity"><strong>{user.fullName}</strong><span>{user.email}</span></div>
              <Link to="/profile" onClick={() => setAccountOpen(false)}><UserRound size={17} /> My Profile</Link>
              <Link to="/settings" onClick={() => setAccountOpen(false)}><Settings size={17} /> Settings</Link>
              <button type="button" disabled={signingOut} onClick={signOut}><LogOut size={17} />{signingOut ? "Signing out…" : "Log Out"}</button>
            </div>}
          </div>
        </div>
      </header>
      {children}
    </div>
    <dialog ref={drawer} id="workspace-drawer" className="pp-work-drawer" aria-label="Workspace menu" onCancel={(event) => { event.preventDefault(); setDrawerOpen(false); }} onClick={(event) => {
      if (event.target === drawer.current) setDrawerOpen(false);
    }}>
      <div className="pp-work-drawer-inner">
        <div className="pp-drawer-heading"><Brand /><IconButton aria-label="Close navigation" onClick={() => setDrawerOpen(false)}><X size={21} /></IconButton></div>
        <Navigation onNavigate={() => setDrawerOpen(false)} />
        <Link to="/" className="pp-sidebar-home">Public site</Link>
      </div>
    </dialog>
  </div>;
}
WorkspaceShell.propTypes = { title: PropTypes.string.isRequired, theme: PropTypes.oneOf(["dark", "light"]).isRequired, onToggleTheme: PropTypes.func.isRequired, children: PropTypes.node };
