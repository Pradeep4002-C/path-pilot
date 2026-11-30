import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AuthLayout from "../public-site/AuthLayout.jsx";
import { Button, Feedback, LoadingLabel, PasswordField, TextField } from "../public-site/Primitives.jsx";
import { policyDestination } from "../public-site/publicTheme.js";
import { useAuthStore } from "../store/useAuthStore.js";

const terms = policyDestination(import.meta.env.VITE_TERMS_URL);
const privacy = policyDestination(import.meta.env.VITE_PRIVACY_URL);
const showPolicies = Boolean(terms && privacy);

export default function SignupPage() {
  const { state } = useLocation();
  const signup = useAuthStore((store) => store.signup);
  const pending = useAuthStore((store) => store.isSigningUp);
  const serverError = useAuthStore((store) => store.signupError);
  const clearError = useAuthStore((store) => store.clearAuthFormError);
  const [fields, setFields] = useState({ fullName: "", email: "", password: "", confirmPassword: "", agreeToTerms: false });
  const [errors, setErrors] = useState({});

  useEffect(() => { clearError("signup"); }, [clearError]);

  const update = (event) => {
    const { name, type, value, checked } = event.target;
    setFields((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    if (serverError) clearError("signup");
  };

  function submit(event) {
    event.preventDefault();
    if (pending) return;
    const fullName = fields.fullName.trim();
    const email = fields.email.trim();
    const { password, confirmPassword, agreeToTerms } = fields;
    const invalid = {};
    if (!fullName || fullName.length > 100) invalid.fullName = "Enter your full name, up to 100 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) invalid.email = "Enter a valid email address.";
    if (password.length < 6) invalid.password = "Use at least 6 characters.";
    else if (new TextEncoder().encode(password).length > 72) invalid.password = "Use at most 72 UTF-8 bytes.";
    if (password !== confirmPassword || !confirmPassword) invalid.confirmPassword = "Enter the same password again.";
    if (showPolicies && !agreeToTerms) invalid.agreeToTerms = "Confirm that you agree before continuing.";
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      event.currentTarget.elements.namedItem(first)?.focus();
      return;
    }
    void signup({ fullName, email, password });
  }

  return <AuthLayout mode="signup" title="Create your account" description="Give your placement preparation a place to start.">
    <form className="pp-auth-form" onSubmit={submit} noValidate aria-busy={pending}>
      <Feedback>{serverError}</Feedback>
      <TextField
        id="signup-name" name="fullName" label="Full name" autoComplete="name" placeholder="Your full name"
        required maxLength={100} value={fields.fullName} onChange={update} error={errors.fullName}
      />
      <TextField
        id="signup-email" name="email" label="Email address" type="email" autoComplete="username"
        inputMode="email" placeholder="you@example.com" required maxLength={254}
        value={fields.email} onChange={update} error={errors.email}
      />
      <PasswordField
        id="signup-password" name="password" label="Password" autoComplete="new-password"
        required value={fields.password} onChange={update} error={errors.password}
        hint="At least 6 characters, up to 72 UTF-8 bytes."
      />
      <PasswordField
        id="signup-confirm" name="confirmPassword" label="Confirm password" autoComplete="new-password"
        required value={fields.confirmPassword} onChange={update} error={errors.confirmPassword}
      />
      {showPolicies && <div className="pp-policy">
        <div>
          <input
            id="signup-policy" name="agreeToTerms" type="checkbox" required
            checked={fields.agreeToTerms} onChange={update}
            aria-invalid={errors.agreeToTerms ? true : undefined}
            aria-describedby={errors.agreeToTerms ? "signup-policy-error" : undefined}
          />
          <label htmlFor="signup-policy">I agree to the <a href={terms}>Terms of Service</a> and <a href={privacy}>Privacy Policy</a>.</label>
        </div>
        {errors.agreeToTerms && <p className="pp-field-error" id="signup-policy-error">{errors.agreeToTerms}</p>}
      </div>}
      <Button type="submit" className="pp-submit" disabled={pending}>
        {pending ? <LoadingLabel>Creating account…</LoadingLabel> : "Create account"}
      </Button>
    </form>
    <p className="pp-auth-alternate">Already have an account? <Link to="/login" state={state}>Log in</Link></p>
  </AuthLayout>;
}
