import { useEffect, useRef, useState } from "react";
import { Camera, UserRound } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore.js";
import { Button, ButtonLink, Feedback, LoadingLabel } from "../public-site/Primitives.jsx";
import { LoadingState, Page, PageHeading, Panel } from "../workspace/WorkspaceUi.jsx";
import Avatar from "../components/Avatar.jsx";

export default function ProfilePage() {
  const { authUser, updateProfile, isUpdatingProfile } = useAuthStore();
  const input = useRef(null);
  const photoActions = useRef(null);
  const pendingFile = useRef(null);
  const [reading, setReading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState(null);
  const busy = reading || isUpdatingProfile;

  function restorePhotoFocus() {
    requestAnimationFrame(() => photoActions.current?.querySelector("button")?.focus({ preventScroll: true }));
  }

  useEffect(() => () => {
    const reader = pendingFile.current;
    pendingFile.current = null;
    if (reader?.readyState === FileReader.LOADING) reader.abort();
  }, []);

  function choosePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy || pendingFile.current) return;
    setMessage(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || !file.size || file.size > 2 * 1024 * 1024) {
      setMessage({ text: "Choose a PNG, JPEG or WebP image up to 2 MB." });
      return;
    }
    setReading(true);
    const reader = new FileReader();
    pendingFile.current = reader;
    function finish(data) {
      if (pendingFile.current !== reader) return;
      pendingFile.current = null;
      setReading(false);
      if (data) setPreview(data);
      else setMessage({ text: "Could not read this image. Choose a valid PNG, JPEG or WebP photo." });
    }
    reader.onerror = () => finish();
    reader.onload = async () => {
      const image = new Image();
      image.src = reader.result;
      try {
        await image.decode();
        finish(reader.result);
      } catch {
        finish();
      }
    };
    reader.readAsDataURL(file);
  }

  async function savePhoto() {
    const accountId = authUser._id;
    setMessage(null);
    const result = await updateProfile({ profilePic: preview });
    if (useAuthStore.getState().authUser?._id !== accountId) return;
    if (result.ok) {
      setPreview(null);
      restorePhotoFocus();
    }
    setMessage(result.ok ? { text: "Profile photo updated.", tone: "success" } : { text: result.message });
  }

  if (!authUser) return <Page><LoadingState>Loading your profile…</LoadingState></Page>;
  const memberSince = new Date(authUser.createdAt);
  const validDate = authUser.createdAt && !Number.isNaN(memberSince.getTime());

  return <Page className="pp-profile-page">
    <PageHeading className="pp-feature-heading pp-tone-teal" icon={UserRound} label="Account" title="Profile" actions={<ButtonLink variant="secondary" to="/settings">Settings</ButtonLink>}>
      View your account details and available photo controls.
    </PageHeading>
    <div className="pp-work-grid pp-profile-grid">
      <Panel title="Profile photo" className="pp-profile-portrait" description={authUser.eligibility?.avatar ? "PNG, JPEG or WebP, up to 2 MB." : "Photo uploads are unavailable for this account."}>
        <div className="pp-profile-photo">
          <span className="pp-portrait-ring"><Avatar person={authUser} size="large" preview={preview || undefined}
            label={preview ? "Profile photo preview" : "Your profile photo"} /></span>
          {authUser.eligibility?.avatar && <><input type="file" id="avatar-upload" hidden ref={input} aria-label="Upload profile photo" accept="image/png,image/jpeg,image/webp" onChange={choosePhoto} disabled={busy} />
          <div className="pp-stack">
            <div className="pp-row" ref={photoActions}>
              <Button variant="secondary" onClick={() => input.current.click()} disabled={busy}>{reading ? <LoadingLabel>Reading photo…</LoadingLabel> :
                <><Camera size={17} aria-hidden="true" /> {preview ? "Choose another photo" : "Change photo"}</>}</Button>
              {preview && <><Button onClick={savePhoto} disabled={busy}>{isUpdatingProfile ? <LoadingLabel>Uploading…</LoadingLabel> : "Save photo"}</Button>
                <Button variant="quiet" onClick={() => { setPreview(null); setMessage(null); restorePhotoFocus(); }} disabled={busy}>Cancel photo change</Button></>}
            </div>
            <p className="pp-hint">{preview ? "This preview shows the circular center crop." : "Saved photos appear on your community posts, comments and in calls."}</p>
          </div></>}
        </div>
        <Feedback tone={message?.tone}>{message?.text}</Feedback>
      </Panel>
      <Panel title="Account details"><dl className="pp-account-fields">
        <div><dt>{authUser.eligibility?.ageBand === "teen" ? "Private display name" : "Full name"}</dt><dd>{authUser.fullName}</dd></div>
        <div><dt>Email address</dt><dd>{authUser.email}</dd></div>
        {validDate && <div><dt>Member since</dt><dd>{memberSince.toLocaleDateString(undefined, { dateStyle: "long" })}</dd></div>}
      </dl></Panel>
    </div>
  </Page>;
}
