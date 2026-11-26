import { lazy, Suspense, useEffect, useState } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Navbar from "./Components/Navbar.jsx";
import Footer from "./Components/Footer.jsx";
import PublicNavbar from "./public-site/PublicNavbar.jsx";
import { readThemePreference, saveThemePreference } from "./public-site/publicTheme.js";
import "./public-site/public.css";
import { useAuthStore } from "./store/useAuthStore.js";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import PlacementsPage from "./pages/PlacementsPage";
import InterviewsPage from "./pages/InterviewsPage";
import GoalsDemo from "./pages/GoalsDemo";
import ProfilePage from "./pages/ProfilePage";
import SettingsPage from "./pages/SettingsPage";
import UserPage from "./pages/UserPage";

const ResumeDemo = lazy(() => import("./pages/ResumeDemo.jsx"));
const Goals = lazy(() => import("./pages/Goals.jsx"));
const CommunityPage = lazy(() => import("./pages/CommunityPage.jsx"));
const Resume = lazy(() => import("./pages/Resume.jsx"));
const VideoCall = lazy(() => import("./pages/VideoCall.jsx"));

const workspacePaths = new Set(["/user", "/goals", "/videocall", "/settings", "/profile", "/community", "/resume"]);
const legacyPublicPaths = new Set(["/placements", "/interviews", "/goalsdemo", "/resume-demo"]);
const titles = {
  "/login": "Log in", "/signup": "Create your account", "/placements": "Placement examples",
  "/interviews": "Interview preparation", "/goalsdemo": "Goal tracker demo", "/resume-demo": "Resume builder demo",
  "/user": "Workspace", "/goals": "Goals", "/videocall": "Video calls", "/settings": "Settings",
  "/profile": "Profile", "/community": "Community", "/resume": "Resume builder",
};

function Loading() {
  return <p role="status" className="p-8 text-center">Loading…</p>;
}

function RequireSession() {
  const { authUser, isCheckingAuth, sessionError, checkAuth } = useAuthStore();
  const location = useLocation();
  if (isCheckingAuth) return <Loading />;
  if (sessionError) return (
    <section className="p-8 text-center">
      <h1 className="mb-3 text-2xl font-semibold">Account service unavailable</h1>
      <p role="alert">{sessionError}</p>
      <button type="button" className="btn mt-4" onClick={checkAuth}>Retry</button>
    </section>
  );
  const from = location.pathname + location.search + location.hash;
  return authUser ? <Outlet /> : <Navigate to="/login" replace state={{ from }} />;
}

function GuestOnly() {
  const { authUser, isCheckingAuth } = useAuthStore();
  const { state } = useLocation();
  if (isCheckingAuth) return <Loading />;
  const from = typeof state?.from === "string" && /^\/(?![\\/])/.test(state.from) ? state.from : "/user";
  return authUser ? <Navigate to={from} replace /> : <Outlet />;
}

export default function App() {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const userId = useAuthStore((state) => state.authUser?._id);
  useEffect(() => { checkAuth(); }, [checkAuth]);
  const { pathname, hash } = useLocation();
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  const workspace = workspacePaths.has(path);
  const [preference, setPreference] = useState(readThemePreference);
  const publicTheme = preference ?? "dark";
  const legacyTheme = preference === "dark" ? "dracula" : "lemonade";
  const toggleTheme = () => {
    const dark = workspace ? legacyTheme === "dracula" : publicTheme === "dark";
    const next = dark ? "light" : "dark";
    setPreference(next);
    saveThemePreference(next);
  };
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = legacyTheme;
    root.classList.toggle("dark", legacyTheme === "dracula");
  }, [legacyTheme]);
  useEffect(() => {
    document.title = path === "/" ? "PathPilot | Placement preparation" : `${titles[path] || "Page not found"} | PathPilot`;
    const frame = window.requestAnimationFrame(() => {
      if (hash && document.getElementById(hash.slice(1))) {
        document.getElementById(hash.slice(1)).scrollIntoView();
      } else window.scrollTo(0, 0);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [path, hash]);

  return (
    <div className={workspace ? undefined : "pp-site"} data-pp-theme={workspace ? undefined : publicTheme}>
      {!workspace && <a href="#main-content" className="pp-skip">Skip to content</a>}
      {workspace ? <Navbar theme={legacyTheme} onToggleTheme={toggleTheme} /> : <PublicNavbar theme={publicTheme} onToggleTheme={toggleTheme} />}
      <Toaster position="top-center" />
      <main className={workspace ? "min-h-screen" : legacyPublicPaths.has(path) ? "pp-compat" : "pp-public-main"} id="main-content" tabIndex={-1}>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route element={<GuestOnly />}>
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/login" element={<LoginPage />} />
            </Route>
            <Route path="/placements" element={<PlacementsPage />} />
            <Route path="/interviews" element={<InterviewsPage />} />
            <Route path="/goalsdemo" element={<GoalsDemo />} />
            <Route path="/resume-demo" element={<ResumeDemo />} />
            <Route element={<RequireSession />}>
              <Route path="/user" element={<UserPage />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/videocall" element={<VideoCall />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/community" element={<CommunityPage />} />
              <Route path="/resume" element={<Resume key={userId} />} />
            </Route>
            <Route path="*" element={<section className="pp-not-found p-8 text-center">
              <h1 className="text-3xl font-semibold">Page not found</h1>
              <p className="my-3">The address may have changed.</p>
              <Link className="pp-text-link" to="/">Return to PathPilot</Link>
            </section>} />
          </Routes>
        </Suspense>
      </main>
      {!workspace && <Footer />}
    </div>
  );
}
