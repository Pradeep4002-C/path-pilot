import { Link } from "react-router-dom";

export default function SettingsPage() {
  return <section className="mx-auto max-w-2xl p-6">
    <h1 className="mb-3 text-3xl font-semibold">Settings</h1>
    <p>Account preferences are currently unavailable. You can update your profile photo from your profile.</p>
    <Link to="/profile" className="link mt-4 inline-block">Open profile</Link>
  </section>;
}
