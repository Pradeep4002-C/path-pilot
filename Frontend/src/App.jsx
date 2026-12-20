import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { CircleAlert, Compass } from "lucide-react";
import { Toaster } from "react-hot-toast";
import WorkspaceShell from "./workspace/WorkspaceShell.jsx";
import Footer from "./public-site/Footer.jsx";
import PublicNavbar from "./public-site/PublicNavbar.jsx";
import { Button, ButtonLink } from "./public-site/Primitives.jsx";
import { readThemePreference, saveThemePreference } from "./public-site/publicTheme.js";
import { EmptyState, LoadingState, Page } from "./workspace/WorkspaceUi.jsx";
import "./public-site/public.css";
import "./workspace/workspace.css";
import { accountChangedKey, hasSessionHint, useAuthStore } from "./store/useAuthStore.js";
import { localPreview } from "./lib/config.js";
import LandingPage from "./pages/LandingPage";
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const SignupPage = lazy(() => import("./pages/SignupPage.jsx"));
const EligibilityPage = lazy(() => import("./pages/EligibilityPage.jsx"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage.jsx"));
const TermsPage = lazy(() => import("./pages/TermsPage.jsx"));

const PlacementsPage = lazy(() => import("./pages/PlacementsPage.jsx"));
const InterviewsPage = lazy(() => import("./pages/InterviewsPage.jsx"));
const GoalsDemo = lazy(() => import("./pages/GoalsDemo.jsx"));
const ResumeDemo = lazy(() => import("./pages/ResumeDemo.jsx"));
const UserPage = lazy(() => import("./pages/UserPage.jsx"));
const ProfilePage = lazy(() => import("./pages/ProfilePage.jsx"));
const SettingsPage = lazy(() => import("./pages/SettingsPage.jsx"));
const Goals = lazy(() => import("./pages/Goals.jsx"));
const CommunityPage = lazy(() => import("./pages/CommunityPage.jsx"));
const Resume = lazy(() => import("./pages/Resume.jsx"));
const VideoCall = lazy(() => import("./pages/VideoCall.jsx"));

const ApplicationsPage = lazy(() => import("./pages/ApplicationsPage.jsx"));
const QuestionBankPage = lazy(() => import("./pages/QuestionBankPage.jsx"));
const ReadinessPage = lazy(() => import("./pages/ReadinessPage.jsx"));

const workspacePaths = new Set(["/user", "/goals", "/videocall", "/settings", "/profile", "/community", "/resume", "/placements", "/interviews", "/applications", "/interviews/questions", "/readiness"]);
const publicPaths = new Set(["/", "/placements", "/interviews", "/goalsdemo", "/resume-demo", "/privacy", "/terms"]);
const titles = {
  "/login": "Log in", "/signup": "Create your account", "/placements": "Placement examples",
  "/interviews": "Interview preparation", "/goalsdemo": "Goal tracker demo", "/resume-demo": "Resume builder demo",
  "/user": "Dashboard", "/goals": "Goals", "/videocall": "Video calls", "/settings": "Settings",
  "/applications": "Application tracker", "/interviews/questions": "Question bank", "/readiness": "Placement readiness",
  "/profile": "Profile", "/community": "Community", "/resume": "Resume Studio", "/privacy": "Privacy", "/terms": "Terms", "/account-eligibility": "Account eligibility",
};

function RequireSession() {
  const { authUser, isCheckingAuth, sessionError, checkAuth } = useAuthStore();
  const location = useLocation();
  if (isCheckingAuth) return <LoadingState>{localPreview ? "Checking your session…" : "Checking your session… The server can take about a minute to start after inactivity."}</LoadingState>;
  if (sessionError) return <Page className="pp-recovery-page"><EmptyState as="h1" icon={CircleAlert} title="Account service unavailable" action={<Button onClick={checkAuth}>Retry</Button>}>{sessionError}</EmptyState></Page>;
  const from = location.pathname + location.search + location.hash;
  if (!authUser) return <Navigate to="/login" replace state={{ from }} />;
  const path = location.pathname.toLowerCase().replace(/\/+$/, "");
  if (path === "/account-eligibility") return <Outlet />;
  if (!authUser.eligibility?.workspace) return <Navigate to="/account-eligibility" replace state={{ from }} />;
  if (["/community", "/videocall"].includes(path) && !authUser.eligibility.collaboration) {
    return <Page><EmptyState as="h1" icon={CircleAlert} title="This feature is unavailable for your account" action={<ButtonLink to="/user">Return to your workspace</ButtonLink>}>Community and calls are limited to eligible adult accounts when those features are enabled.</EmptyState></Page>;
  }
  return <Outlet />;
}

function GuestOnly() {
  const { authUser, isCheckingAuth } = useAuthStore();
  const { state } = useLocation();
  if (isCheckingAuth && hasSessionHint()) return <LoadingState>{localPreview ? "Checking your session…" : "Checking your session… The server can take about a minute to start after inactivity."}</LoadingState>;
  const from = typeof state?.from === "string" && /^\/(?![\\/])/.test(state.from) ? state.from : "/user";
  return authUser ? <Navigate to={authUser.eligibility?.workspace ? from : "/account-eligibility"} replace /> : <Outlet />;
}

// Wait for lazy route content before looking up a fragment on first visit.
function RouteScroll() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const target = hash && document.getElementById(hash.slice(1));
      if (target) target.scrollIntoView();
      else window.scrollTo(0, 0);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const userId = useAuthStore((state) => state.authUser?._id);
  const eligible = useAuthStore((state) => state.authUser?.eligibility?.workspace);
  const { pathname } = useLocation();
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  const workspace = Boolean(userId && eligible) && workspacePaths.has(path);
  const [theme, setTheme] = useState(() => readThemePreference() ?? "dark");
  const chooseTheme = (next) => { setTheme(next); saveThemePreference(next); };
  const toggleTheme = () => chooseTheme(theme === "dark" ? "light" : "dark");

  const requiresSession = (workspacePaths.has(path) && !publicPaths.has(path)) || path === "/account-eligibility" || path === "/login";
  useEffect(() => { if (requiresSession || hasSessionHint()) void checkAuth(); }, [requiresSession, checkAuth]);
  useEffect(() => {
    const refresh = () => { if (useAuthStore.getState().authUser) void checkAuth(true); };
    const sync = (event) => { if (event.key === accountChangedKey && (hasSessionHint() || useAuthStore.getState().authUser)) void checkAuth(true); };
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", sync);
    };
  }, [checkAuth]);
  useEffect(() => {
    document.title = path === "/" ? "PathPilot | Placement preparation" : `${titles[path] || "Page not found"} | PathPilot`;
  }, [path]);

  const main = <main className="pp-public-main pp-route-main" id="main-content" tabIndex={-1}>
    <Suspense fallback={<LoadingState />}>
      <RouteScroll />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/placements" element={<PlacementsPage />} />
        <Route path="/interviews" element={<InterviewsPage />} />
        <Route path="/goalsdemo" element={<GoalsDemo />} />
        <Route path="/resume-demo" element={<ResumeDemo />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route element={<GuestOnly />}>
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/login" element={<LoginPage />} />
        </Route>
        <Route element={<RequireSession />}>
          <Route path="/account-eligibility" element={<EligibilityPage key={userId} />} />
          <Route path="/user" element={<UserPage />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/videocall" element={<VideoCall />} />
          <Route path="/settings" element={<SettingsPage theme={theme} chooseTheme={chooseTheme} />} />
          <Route path="/profile" element={<ProfilePage key={userId} />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/applications" element={<ApplicationsPage key={userId} />} />
          <Route path="/interviews/questions" element={<QuestionBankPage key={userId} />} />
          <Route path="/readiness" element={<ReadinessPage key={userId} />} />
          <Route path="/resume" element={<Resume key={userId} />} />
        </Route>
        <Route path="*" element={<Page className="pp-recovery-page"><EmptyState as="h1" icon={Compass} title="Page not found" action={<ButtonLink to={userId ? "/user" : "/"}>Return to PathPilot</ButtonLink>}>The address may have changed.</EmptyState></Page>} />
      </Routes>
    </Suspense>
  </main>;

  return <div className="pp-site" data-pp-theme={theme}>
    <a href="#main-content" className="pp-skip">Skip to content</a>
    <Toaster position="top-center" toastOptions={{ className: "pp-toast" }} />
    {workspace ? <WorkspaceShell key={userId} title={titles[path]} theme={theme} onToggleTheme={toggleTheme}>{main}</WorkspaceShell> : <>
      <PublicNavbar theme={theme} onToggleTheme={toggleTheme} />{main}<Footer />
    </>}
  </div>;
}
