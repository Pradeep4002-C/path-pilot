import { useEffect, useState } from "react";
import { Briefcase, FileText, Home, LogOut, Menu, Moon, Settings, Sun, User, Users, Video, X } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore";

const publicLinks = [["/", "Home", Home], ["/placements", "Placements", Briefcase], ["/interviews", "Interviews", Video], ["/goalsdemo", "Goal Tracker", Users], ["/resume-demo", "Resume Demo", FileText]];
const workspaceLinks = [["/user", "Dashboard", Home], ["/goals", "Goals", FileText], ["/resume", "Resume", FileText], ["/community", "Community", Users], ["/videocall", "Calls", Video]];

export default function Navbar() {
  const authUser = useAuthStore((state) => state.authUser);
  const logout = useAuthStore((state) => state.logout);
  const isLoggingOut = useAuthStore((state) => state.isLoggingOut);
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("pathpilot-theme") === "dracula" ? "dracula" : "lemonade"; }
    catch { return "lemonade"; }
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.classList.toggle("dark", theme === "dracula");
    try { localStorage.setItem("pathpilot-theme", theme); } catch { /* storage may be disabled */ }
  }, [theme]);

  const links = authUser ? workspaceLinks : publicLinks;
  const closeMenus = () => { setMobileOpen(false); setAccountOpen(false); };
  const closeOnEscape = (event) => {
    if (event.key !== "Escape") return;
    if (mobileOpen) document.getElementById("mobile-menu-trigger")?.focus();
    else if (accountOpen) document.getElementById("account-trigger")?.focus();
    closeMenus();
  };
  const handleLogout = async () => {
    if (await logout()) {
      closeMenus();
      navigate("/login", { replace: true });
    }
  };
  const renderLinks = () => links.map(([path, label, Icon]) => (
    <NavLink end key={path} to={path} onClick={closeMenus}
      className={({ isActive }) => `flex items-center gap-2 rounded-full px-3 py-2 ${isActive ? "bg-primary text-primary-content" : "hover:bg-base-200"}`}>
      <Icon size={16} aria-hidden="true" />{label}
    </NavLink>
  ));
  const accountLinks = () => <>
    <Link to="/profile" onClick={closeMenus} className="flex items-center gap-2 px-3 py-2"><User size={16} /> My Profile</Link>
    <Link to="/settings" onClick={closeMenus} className="flex items-center gap-2 px-3 py-2"><Settings size={16} /> Settings</Link>
    <button type="button" disabled={isLoggingOut} onClick={handleLogout} className="flex items-center gap-2 px-3 py-2 text-left">
      <LogOut size={16} /> {isLoggingOut ? "Signing out…" : "Log Out"}
    </button>
  </>;

  return <>
    <div aria-hidden="true" className="h-[70px]" />
    <nav aria-label="Primary" onKeyDown={closeOnEscape}
      className={`fixed inset-x-0 top-0 z-50 h-[70px] py-3 text-base-content ${scrolled ? "bg-base-100/95 shadow-md backdrop-blur-sm" : "bg-base-100"}`}>
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-4">
        <Link to={authUser ? "/user" : "/"} onClick={closeMenus} className="group flex items-center gap-2">
          <img src="/pathpilot.svg" alt="" className="h-8 w-8 rounded-lg bg-primary/10 p-1" />
          <span className="text-xl font-bold">PathPilot</span>
          <span className="hidden rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold xl:inline">Student Edition</span>
        </Link>
        <div className="hidden items-center gap-1 lg:flex">{renderLinks()}</div>
        <div className="flex items-center gap-2">
          <button type="button" className="rounded-full p-2" aria-label="Toggle theme" aria-pressed={theme === "dracula"}
            onClick={() => setTheme(theme === "dracula" ? "lemonade" : "dracula")}>
            {theme === "dracula" ? <Moon size={20} /> : <Sun size={20} className="text-amber-600" />}
          </button>
          {authUser ? <div className="relative" onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setAccountOpen(false);
          }}>
            <button id="account-trigger" type="button" aria-label="Account menu" aria-expanded={accountOpen}
              aria-controls="account-links" className="flex items-center gap-2"
              onClick={() => { setMobileOpen(false); setAccountOpen(!accountOpen); }}>
              <img src={authUser.profilePic || "/avatar.png"} alt="" className="h-9 w-9 rounded-full border-2 border-primary object-cover" />
              <span className="hidden max-w-28 truncate text-sm xl:block">{authUser.fullName}</span>
            </button>
            {accountOpen && <div id="account-links" className="absolute right-0 mt-2 flex w-56 flex-col rounded-lg border bg-base-100 p-2 shadow-lg">
              <p className="truncate px-3 py-2 text-sm">{authUser.email}</p>
              {accountLinks()}
            </div>}
          </div> : <div className="hidden items-center gap-3 lg:flex">
            <Link to="/login" className="link">Log In</Link>
            <Link to="/signup" className="rounded-full bg-primary px-4 py-2 text-primary-content">Sign Up</Link>
          </div>}
          <button id="mobile-menu-trigger" type="button" aria-label="Navigation menu" aria-expanded={mobileOpen}
            aria-controls="mobile-links" className="rounded-md p-2 lg:hidden"
            onClick={() => { setAccountOpen(false); setMobileOpen(!mobileOpen); }}>
            {mobileOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </nav>
    {mobileOpen && <nav id="mobile-links" aria-label="Mobile navigation" onKeyDown={closeOnEscape}
      className="fixed bottom-0 right-0 top-[70px] z-40 w-64 space-y-1 overflow-y-auto bg-base-100 p-4 shadow-xl lg:hidden">
      {renderLinks()}
      <div className="mt-2 flex flex-col border-t pt-2">
        {authUser ? accountLinks() : <>
          <Link className="px-3 py-2" to="/login" onClick={closeMenus}>Log In</Link>
          <Link className="px-3 py-2" to="/signup" onClick={closeMenus}>Sign Up</Link>
        </>}
      </div>
    </nav>}
  </>;
}
