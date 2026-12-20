import { Copy } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { supportEmail } from "./EligibilityControls.jsx";
import { Brand, Button, Container } from "./Primitives.jsx";
import { useAuthStore } from "../store/useAuthStore.js";

async function copySupportEmail() {
  try {
    await navigator.clipboard.writeText(supportEmail);
    toast.success("Email copied", { id: "support-email", duration: 2000 });
  } catch {
    toast.error("Select the email address and copy it manually.", { id: "support-email" });
  }
}

export default function Footer() {
  const authUser = useAuthStore((state) => state.authUser);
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
          {authUser ? <Link to={authUser.eligibility?.workspace ? "/user" : "/account-eligibility"}>Open account</Link> : <>
            <Link to="/login">Log in</Link>
            <Link to="/signup">Create an account</Link>
          </>}
        </nav>
        <section className="pp-footer-support" aria-labelledby="footer-support-heading">
          <h2 id="footer-support-heading">Contact &amp; Support</h2>
          <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
          <Button variant="secondary" onClick={copySupportEmail}>
            <Copy size={16} aria-hidden="true" /> Copy email
          </Button>
        </section>
      </div>
      <div className="pp-footer-base">
        <span>PathPilot · Placement preparation</span>
        <div className="pp-footer-meta">
          <Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/privacy#requests">Account requests</Link><Link to="/terms#reporting">Report abuse</Link>
        </div>
      </div>
    </Container>
  </footer>;
}
