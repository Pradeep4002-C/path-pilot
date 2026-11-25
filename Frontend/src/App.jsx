import { lazy, Suspense, useEffect } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Navbar from "./Components/Navbar.jsx";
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

  return (
    <>
      <Navbar />
      <Toaster position="top-center" />
      <main className="min-h-screen" id="main-content">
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
            <Route path="*" element={<section className="p-8 text-center">
              <h1 className="text-3xl font-semibold">Page not found</h1>
              <p className="my-3">The address may have changed.</p>
              <Link className="link" to="/">Return to PathPilot</Link>
            </section>} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}
