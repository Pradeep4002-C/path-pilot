import { Link } from "react-router-dom";
import { Brand, Container } from "../public-site/Primitives.jsx";
import { policyDestination } from "../public-site/publicTheme.js";
import { useAuthStore } from "../store/useAuthStore.js";

export default function Footer() {
  const authUser = useAuthStore((state) => state.authUser);
  const terms = policyDestination(import.meta.env.VITE_TERMS_URL);
  const privacy = policyDestination(import.meta.env.VITE_PRIVACY_URL);
  return <footer className="pp-footer">
    <Container>
      <div className="pp-footer-grid">
        <div className="pp-footer-brand">
          <Brand />
          <p>A focused workspace for placement preparation, from your first goal to your next interview.</p>
        </div>
        <nav aria-label="Product resources">
          <h2>Explore</h2>
          <Link to="/goalsdemo">Goal tracker demo</Link>
          <Link to="/resume-demo">Resume builder demo</Link>
          <Link to="/interviews">Interview preparation</Link>
          <Link to="/placements">Placement examples</Link>
        </nav>
        <nav aria-label="Account links">
          <h2>Account</h2>
          {authUser ? <Link to="/user">Open workspace</Link> : <>
            <Link to="/login">Log in</Link>
            <Link to="/signup">Create an account</Link>
          </>}
        </nav>
      </div>
      <div className="pp-footer-base">
        <span>PathPilot · Placement preparation</span>
        <div className="pp-footer-meta">
          <a href="https://github.com/Pradeep4002-C/path_pilot">Project repository</a>
          {terms && <a href={terms}>Terms</a>}
          {privacy && <a href={privacy}>Privacy</a>}
        </div>
      </div>
    </Container>
  </footer>;
}
