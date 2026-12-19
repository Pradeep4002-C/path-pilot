import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import AuthLayout from "../public-site/AuthLayout.jsx";
import { Button, Feedback, LoadingLabel, PasswordField, TextField } from "../public-site/Primitives.jsx";
import { AgeBandField, PolicyAcceptance, PublicAlternatives } from "../public-site/EligibilityControls.jsx";
import { axiosInstance, requestError } from "../lib/axios.js";
import { useAuthStore } from "../store/useAuthStore.js";

const blankFields = { fullName: "", email: "", password: "", confirmPassword: "", acceptedPolicies: false };

export default function SignupPage() {
  const { state } = useLocation();
  const signup = useAuthStore((store) => store.signup);
  const pending = useAuthStore((store) => store.isSigningUp);
  const serverError = useAuthStore((store) => store.signupError);
  const clearError = useAuthStore((store) => store.clearAuthFormError);
  const [ageBand, setAgeBand] = useState("");
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState("");
  const [retry, setRetry] = useState(0);
  const [invitation, setInvitation] = useState("");
  const [invitationVerified, setInvitationVerified] = useState(false);
  const [invitationError, setInvitationError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [fields, setFields] = useState(blankFields);
  const [errors, setErrors] = useState({});

  useEffect(() => { clearError("signup"); }, [clearError]);
  useEffect(() => {
    if (!["adult", "teen"].includes(ageBand)) return;
    const controller = new AbortController();
    axiosInstance.get("/auth/eligibility", { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setOptions(data);
    }).catch((error) => {
      if (!controller.signal.aborted) setOptionsError(requestError(error, "Could not check account availability."));
    });
    return () => controller.abort();
  }, [ageBand, retry]);

  const selectAge = (value) => {
    setAgeBand(value);
    setOptions(null);
    setOptionsError("");
    setInvitation("");
    setInvitationVerified(false);
    setInvitationError("");
    setFields(blankFields);
    setErrors({});
    clearError("signup");
  };

  const update = (event) => {
    const { name, value } = event.target;
    setFields((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    if (serverError) clearError("signup");
  };

  async function verifyInvitation(event) {
    event.preventDefault();
    if (verifying) return;
    setVerifying(true);
    setInvitationError("");
    try {
      const code = invitation.trim();
      await axiosInstance.post("/auth/guardian-invitation/check", { invitation: code });
      setInvitation(code);
      setInvitationVerified(true);
    } catch (error) {
      setInvitationError(requestError(error, "Could not verify the guardian invitation."));
    } finally { setVerifying(false); }
  }

  function submit(event) {
    event.preventDefault();
    if (pending || !options?.policyVersion) return;
    const { password, confirmPassword, acceptedPolicies } = fields;
    const fullName = fields.fullName.trim();
    const email = fields.email.trim();
    const invalid = {};
    if (!fullName || fullName.length > 100) invalid.fullName = "Enter a name up to 100 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) invalid.email = "Enter a valid email address.";
    if (password.length < 6) invalid.password = "Use at least 6 characters.";
    else if (new TextEncoder().encode(password).length > 72) invalid.password = "Use at most 72 UTF-8 bytes.";
    if (password !== confirmPassword || !confirmPassword) invalid.confirmPassword = "Enter the same password again.";
    if (!acceptedPolicies) invalid.acceptedPolicies = "Review and accept the policies before continuing.";
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) { event.currentTarget.elements.namedItem(first)?.focus(); return; }
    void signup({ fullName, email, password, ageBand, acceptedPolicies, policyVersion: options.policyVersion,
      ...(ageBand === "teen" ? { guardianInvitation: invitation } : {}) });
  }

  const canEnterDetails = options?.policyVersion && (ageBand === "adult" ||
    (ageBand === "teen" && options.youthEnrollmentOpen && invitationVerified));
  return <AuthLayout mode="signup" title="Create your account" description="Choose how you want to use PathPilot.">
    <div className="pp-auth-form">
      <AgeBandField value={ageBand} onChange={selectAge} disabled={pending || verifying} />
      {ageBand === "under13" && <Feedback tone="notice">You can use public learning resources without an account. Younger-student registration is unavailable at this stage.</Feedback>}
      {["adult", "teen"].includes(ageBand) && !options && (optionsError
        ? <><Feedback>{optionsError}</Feedback><Button variant="secondary" onClick={() => { setOptionsError(""); setRetry((value) => value + 1); }}>Retry</Button></>
        : <p role="status" className="pp-hint"><LoadingLabel>Checking account availability…</LoadingLabel> The server may need a moment to start.</p>)}
      {ageBand === "teen" && options && !options.youthEnrollmentOpen && <Feedback tone="notice">Student accounts requiring guardian permission are not open yet. You can explore the public resources with your parent or guardian.</Feedback>}
      {ageBand === "teen" && options?.youthEnrollmentOpen && !invitationVerified &&
        <form className="pp-auth-form" onSubmit={verifyInvitation}>
          <Feedback>{invitationError}</Feedback>
          <PasswordField id="guardian-invitation" label="Guardian invitation" name="invitation" autoComplete="off" required maxLength={43}
            value={invitation} onChange={(event) => setInvitation(event.target.value)} hint="Ask your verified parent or guardian for the private invitation issued by PathPilot." />
          <Button type="submit" disabled={verifying || invitation.trim().length !== 43}>{verifying ? <LoadingLabel>Checking invitation…</LoadingLabel> : "Verify invitation"}</Button>
        </form>}
      {canEnterDetails && <form className="pp-auth-form" onSubmit={submit} noValidate aria-busy={pending}>
        <Feedback>{serverError}</Feedback>
        <TextField id="signup-name" name="fullName" label={ageBand === "teen" ? "Private display name" : "Full name"} autoComplete="name"
          required maxLength={100} value={fields.fullName} onChange={update} error={errors.fullName} />
        <TextField id="signup-email" name="email" label={ageBand === "teen" ? "Guardian-approved email" : "Email address"} type="email"
          autoComplete="username" inputMode="email" required maxLength={254} value={fields.email} onChange={update} error={errors.email} />
        <PasswordField id="signup-password" name="password" label="Password" autoComplete="new-password"
          required value={fields.password} onChange={update} error={errors.password} hint="At least 6 characters, up to 72 UTF-8 bytes." />
        <PasswordField id="signup-confirm" name="confirmPassword" label="Confirm password" autoComplete="new-password"
          required value={fields.confirmPassword} onChange={update} error={errors.confirmPassword} />
        <PolicyAcceptance checked={fields.acceptedPolicies} disabled={pending} error={errors.acceptedPolicies}
          onChange={(checked) => { setFields((current) => ({ ...current, acceptedPolicies: checked })); setErrors((current) => ({ ...current, acceptedPolicies: undefined })); }} />
        <Button type="submit" className="pp-submit" disabled={pending}>
          {pending ? <LoadingLabel>Creating account…</LoadingLabel> : "Create account"}
        </Button>
      </form>}
      {!canEnterDetails && <PublicAlternatives />}
    </div>
    <p className="pp-auth-alternate">Already have an account? <Link to="/login" state={state}>Log in</Link></p>
  </AuthLayout>;
}
