import { useEffect, useRef, useState } from "react";
import { Activity, BookOpen, BriefcaseBusiness, ChevronDown, ClipboardList, FileText, LayoutDashboard, LogOut, Menu, MessageSquare, Moon, Settings, Sun, UserRound, UsersRound, Video, X } from "lucide-react";
import PropTypes from "prop-types";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore.js";
import { Brand, IconButton } from "../public-site/Primitives.jsx";
import Avatar from "../components/Avatar.jsx";

const groups = [
  { title: "Workspace", accent: "blue", links: [["/user", "Dashboard", LayoutDashboard], ["/readiness", "Readiness analytics", Activity], ["/goals", "Goals", ClipboardList], ["/resume", "Resume Studio", FileText], ["/community", "Community", MessageSquare]] },
  { title: "Preparation", accent: "violet", links: [["/interviews", "Interview preparation", UsersRound], ["/interviews/questions", "Question bank", BookOpen], ["/placements", "Placement examples", BriefcaseBusiness], ["/applications", "Application tracker", ClipboardList], ["/videocall", "Video calls", Video]] },
  { title: "Account", accent: "teal", links: [["/profile", "Profile", UserRound], ["/settings", "Settings", Settings]] },
];

function Navigation({ onNavigate }) {
  const collaboration = useAuthStore((state) => state.authUser?.eligibility?.collaboration);
  return <nav className="pp-work-nav" aria-label="Workspace navigation">
    {groups.map(({ title, links, accent }) => <div className="pp-work-nav-group" data-accent={accent} key={title}>
      <p>{title}</p>
      {links.filter(([path]) => collaboration || !["/community", "/videocall"].includes(path)).map(([path, name, Icon]) => <NavLink key={path} to={path} end onClick={onNavigate}><Icon size={18} aria-hidden="true" /><span>{name}</span></NavLink>)}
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
  const drawerButton = useRef(null);
  const account = useRef(null);
  const accountButton = useRef(null);

  useEffect(() => {
    setDrawerOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    const modal = drawer.current;
    if (drawerOpen && !modal.open) modal.showModal();
    if (!drawerOpen && modal.open) {
      modal.close();
      if (drawerButton.current?.getClientRects().length) drawerButton.current.focus({ preventScroll: true });
    }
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
          <button ref={drawerButton} type="button" className="pp-icon-button pp-work-mobile-trigger" aria-label="Navigation menu" aria-expanded={drawerOpen} aria-controls="workspace-drawer" onClick={() => setDrawerOpen(true)}><Menu size={21} aria-hidden="true" /></button>
          <span>{title}</span>
        </div>
        <div className="pp-work-topbar-actions">
          <IconButton aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={onToggleTheme}><ThemeIcon size={18} aria-hidden="true" /></IconButton>
          <div className="pp-work-account" ref={account}
            onBlur={(event) => { if (!account.current?.contains(event.relatedTarget)) setAccountOpen(false); }}
            onKeyDown={(event) => { if (event.key === "Escape") { setAccountOpen(false); accountButton.current?.focus(); } }}>
            <button ref={accountButton} type="button" className="pp-work-account-trigger" aria-label="Account menu" aria-expanded={accountOpen} aria-controls={accountOpen ? "workspace-account-menu" : undefined} onClick={() => setAccountOpen(!accountOpen)}>
              <Avatar person={user} />
              <span className="pp-work-account-name">{user.fullName}</span><ChevronDown size={15} aria-hidden="true" />
            </button>
            {accountOpen && <div className="pp-work-account-menu" id="workspace-account-menu">
              <div className="pp-account-identity"><Avatar person={user} /><div><strong>{user.fullName}</strong><span>{user.email}</span></div></div>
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
        <div className="pp-drawer-identity"><Avatar person={user} /><span>{user.fullName}</span></div>
        <Navigation onNavigate={() => setDrawerOpen(false)} />
        <Link to="/" className="pp-sidebar-home">Public site</Link>
      </div>
    </dialog>
  </div>;
}
WorkspaceShell.propTypes = { title: PropTypes.string.isRequired, theme: PropTypes.oneOf(["dark", "light"]).isRequired, onToggleTheme: PropTypes.func.isRequired, children: PropTypes.node };
