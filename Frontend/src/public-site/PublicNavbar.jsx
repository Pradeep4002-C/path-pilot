import { useEffect, useRef, useState } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import PropTypes from "prop-types";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore.js";
import { Brand, ButtonLink, Container, IconButton } from "./Primitives.jsx";

const links = [
  ["/goalsdemo", "Goals"],
  ["/resume-demo", "Resume"],
  ["/interviews", "Interviews"],
  ["/placements", "Placements"],
];

export default function PublicNavbar({ theme, onToggleTheme }) {
  const [open, setOpen] = useState(false);
  const authUser = useAuthStore((state) => state.authUser);
  const { pathname, hash } = useLocation();
  const trigger = useRef(null);
  const header = useRef(null);
  const ThemeIcon = theme === "dark" ? Sun : Moon;

  useEffect(() => { setOpen(false); }, [pathname, hash]);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = (event) => { if (event.matches) setOpen(false); };
    const closeOutside = (event) => {
      if (!header.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    if (desktop.matches) setOpen(false);
    desktop.addEventListener("change", closeOnDesktop);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const navLinks = () => <>
    <Link to="/#capabilities" aria-current={pathname === "/" && hash === "#capabilities" ? "location" : undefined} onClick={() => setOpen(false)}>Product</Link>
    {links.map(([to, label]) => <NavLink key={to} to={to} end onClick={() => setOpen(false)}>{label}</NavLink>)}
  </>;

  const actions = () => authUser
    ? <ButtonLink to="/user" onClick={() => setOpen(false)}>Open workspace</ButtonLink>
    : <>
      <ButtonLink to="/login" variant="quiet" onClick={() => setOpen(false)}>Log in</ButtonLink>
      <ButtonLink to="/signup" onClick={() => setOpen(false)}>Get started</ButtonLink>
    </>;

  return <header className="pp-header" ref={header}>
    <Container className="pp-navbar">
      <Brand />
      <nav aria-label="Primary navigation" className="pp-nav-links">{navLinks()}</nav>
      <div className="pp-nav-actions">
        <IconButton aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={onToggleTheme}>
          <ThemeIcon size={18} aria-hidden="true" />
        </IconButton>
        <div className="pp-desktop-actions">{actions()}</div>
        <button
          className="pp-icon-button pp-menu-trigger" type="button" ref={trigger}
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open} aria-controls="pp-mobile-navigation" onClick={() => setOpen((current) => !current)}
        >
          {open ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
        </button>
      </div>
    </Container>
    <nav id="pp-mobile-navigation" aria-label="Mobile navigation" className="pp-mobile-nav" hidden={!open}>
      <Container>
        <div className="pp-mobile-links">{navLinks()}</div>
        <div className="pp-mobile-actions">{actions()}</div>
      </Container>
    </nav>
  </header>;
}
PublicNavbar.propTypes = { theme: PropTypes.oneOf(["light", "dark"]).isRequired, onToggleTheme: PropTypes.func.isRequired };
