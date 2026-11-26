import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore.js";
import { Button, ButtonLink, Feedback, LoadingLabel } from "../public-site/Primitives.jsx";
import { LoadingState, Page, PageHeading, Panel } from "../workspace/WorkspaceUi.jsx";

export default function ProfilePage() {
  const { authUser, updateProfile, isUpdatingProfile } = useAuthStore();
  const input = useRef(null);
  const [reading, setReading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState(null);
  const busy = reading || isUpdatingProfile;

  function upload(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file || busy) return;
    setMessage(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setMessage({ text: "Choose a PNG, JPEG or WebP image up to 2 MB." });
      return;
    }
    setReading(true);
    const reader = new FileReader();
    reader.onerror = () => { setReading(false); setMessage({ text: "Could not read the photo." }); };
    reader.onload = async () => {
      setPreview(reader.result);
      const success = await updateProfile({ profilePic: reader.result });
      setPreview(null);
      setReading(false);
      setMessage(success ? { text: "Profile photo updated.", tone: "notice" } : { text: "Could not update your profile photo. Try again." });
    };
    reader.readAsDataURL(file);
  }

  if (!authUser) return <Page><LoadingState>Loading your profile…</LoadingState></Page>;
  const memberSince = new Date(authUser.createdAt);
  const validDate = authUser.createdAt && !Number.isNaN(memberSince.getTime());

  return <Page>
    <PageHeading label="Account" title="Profile" actions={<ButtonLink variant="secondary" to="/settings">Settings</ButtonLink>}>
      View your account details and update your profile photo.
    </PageHeading>
    <div className="pp-work-grid">
      <Panel title="Account details"><dl className="pp-account-fields">
        <div><dt>Full name</dt><dd>{authUser.fullName}</dd></div>
        <div><dt>Email address</dt><dd>{authUser.email}</dd></div>
        {validDate && <div><dt>Member since</dt><dd>{memberSince.toLocaleDateString(undefined, { dateStyle: "long" })}</dd></div>}
      </dl></Panel>
      <Panel title="Profile photo" description="PNG, JPEG or WebP, up to 2 MB.">
        <div className="pp-profile-photo">
          <img src={preview || authUser.profilePic || "/avatar.png"} alt="Your profile photo" />
          <input type="file" id="avatar-upload" hidden ref={input} aria-label="Upload profile photo" accept="image/png,image/jpeg,image/webp" onChange={upload} disabled={busy} />
          <Button variant="secondary" onClick={() => input.current.click()} disabled={busy}>{busy ? <LoadingLabel>Uploading…</LoadingLabel> :
            <><Camera size={17} aria-hidden="true" /> Change photo</>}</Button>
        </div>
        <Feedback tone={message?.tone}>{message?.text}</Feedback>
      </Panel>
    </div>
  </Page>;
}
