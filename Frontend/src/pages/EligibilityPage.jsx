import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import AuthLayout from "../public-site/AuthLayout.jsx";
import { Button, Feedback, LoadingLabel, PasswordField } from "../public-site/Primitives.jsx";
import { AgeBandField, PolicyAcceptance, PublicAlternatives } from "../public-site/EligibilityControls.jsx";
import { useAuthStore } from "../store/useAuthStore.js";

export default function EligibilityPage() {
  const account = useAuthStore((state) => state.authUser);
  const confirm = useAuthStore((state) => state.confirmEligibility);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  const access = account?.eligibility;
  const [ageBand, setAgeBand] = useState(access?.ageBand || "");
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [invitation, setInvitation] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (access?.workspace) return <Navigate to="/user" replace />;
  const unavailable = access?.status === "suspended" || (access?.status === "guardian-required" && access?.ageBand === "adult");
  const canReview = !unavailable && (ageBand === "adult" || (ageBand === "teen" && access?.youthEnrollmentOpen));

  async function submit(event) {
    event.preventDefault();
    if (pending || !canReview) return;
    setPending(true);
    setError("");
    const result = await confirm({ ageBand, acceptedPolicies, policyVersion: access.policyVersion,
      ...(ageBand === "teen" ? { guardianInvitation: invitation.trim() } : {}) });
    setPending(false);
    if (!result.ok) setError(result.message);
  }

  return <AuthLayout mode="signup" title="Review account eligibility" description="Your saved records are retained while account access is reviewed. Public learning resources remain available.">
    <form className="pp-auth-form" onSubmit={submit}>
      {unavailable ? <Feedback tone="notice">Contact PathPilot support to review your account access.</Feedback> :
        <AgeBandField value={ageBand} disabled={pending || !!access?.ageBand} onChange={(value) => { setAgeBand(value); setAcceptedPolicies(false); setInvitation(""); setError(""); }} />}
      {!unavailable && ageBand === "under13" && <Feedback tone="notice">Contact support with a parent or guardian if you need help with your existing account. Public resources remain available.</Feedback>}
      {!unavailable && ageBand === "teen" && !access?.youthEnrollmentOpen && <Feedback tone="notice">Guardian-consented student accounts are not currently open. Contact support with your parent or guardian.</Feedback>}
      {canReview && <>
        {ageBand === "teen" && <PasswordField id="review-guardian-invitation" label="Current guardian invitation" autoComplete="off" required
          maxLength={43} value={invitation} onChange={(event) => setInvitation(event.target.value)} />}
        <PolicyAcceptance checked={acceptedPolicies} onChange={setAcceptedPolicies} disabled={pending} />
        <Feedback>{error}</Feedback>
        <Button type="submit" disabled={pending || !acceptedPolicies}>{pending ? <LoadingLabel>Confirming eligibility…</LoadingLabel> : "Confirm eligibility"}</Button>
      </>}
      <PublicAlternatives />
      <Button variant="secondary" onClick={async () => { if (await logout()) navigate("/", { replace: true }); }}>Sign out</Button>
    </form>
  </AuthLayout>;
}
