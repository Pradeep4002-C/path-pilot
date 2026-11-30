import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AuthLayout from "../public-site/AuthLayout.jsx";
import { Button, Feedback, LoadingLabel, PasswordField, TextField } from "../public-site/Primitives.jsx";
import { useAuthStore } from "../store/useAuthStore.js";

export default function LoginPage() {
  const { state } = useLocation();
  const login = useAuthStore((store) => store.login);
  const pending = useAuthStore((store) => store.isLoggingIn);
  const serverError = useAuthStore((store) => store.loginError);
  const sessionExpired = useAuthStore((store) => store.sessionExpired);
  const clearError = useAuthStore((store) => store.clearAuthFormError);
  const [fields, setFields] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});

  useEffect(() => { clearError("login"); }, [clearError]);

  const update = (event) => {
    const { name, value } = event.target;
    setFields((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    if (serverError) clearError("login");
  };

  function submit(event) {
    event.preventDefault();
    if (pending) return;
    const email = fields.email.trim();
    const invalid = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) invalid.email = "Enter a valid email address.";
    if (!fields.password) invalid.password = "Enter your password.";
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      event.currentTarget.elements.namedItem(first)?.focus();
      return;
    }
    void login({ email, password: fields.password });
  }

  return <AuthLayout mode="login" title="Welcome back" description="Log in to your PathPilot workspace.">
    {sessionExpired && <Feedback tone="notice">Your session expired. Log in again to continue.</Feedback>}
    <form className="pp-auth-form" onSubmit={submit} noValidate aria-busy={pending}>
      <Feedback>{serverError}</Feedback>
      <TextField
        id="login-email" name="email" label="Email address" type="email" autoComplete="username"
        inputMode="email" placeholder="you@example.com" required maxLength={254}
        value={fields.email} onChange={update} error={errors.email}
      />
      <PasswordField
        id="login-password" name="password" label="Password" autoComplete="current-password"
        required maxLength={4096} value={fields.password} onChange={update} error={errors.password}
      />
      <Button type="submit" className="pp-submit" disabled={pending}>
        {pending ? <LoadingLabel>Logging in…</LoadingLabel> : "Log in"}
      </Button>
    </form>
    <p className="pp-auth-alternate">New to PathPilot? <Link to="/signup" state={state}>Create an account</Link></p>
  </AuthLayout>;
}
