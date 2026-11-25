import { useState } from "react";
import { Mail, Lock, ArrowRight, Loader2 } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore.js";
import { Link, useLocation } from "react-router-dom";

const LoginPage = () => {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const { login, isLoggingIn, sessionExpired } = useAuthStore();
  const { state } = useLocation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isLoggingIn) await login({ ...formData, email: formData.email.trim() });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8  p-8 rounded-xl shadow-2xl transform transition-all duration-500 hover:scale-[1.01]">
        <div className="text-center">
          <h2 className="text-4xl font-bold text-base-content mb-2">Welcome Back</h2>
          <p className="text-base-content/70">Continue your placement journey</p>
        </div>

        {sessionExpired && <p role="alert">Your session expired. Sign in again to continue.</p>}
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div className="space-y-4">
            <div className="relative">
              <label htmlFor="login-email" className="text-base-content text-sm font-medium mb-1 block">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-base-content w-5 h-5" />
                <input
                  type="email"
                  id="login-email"
                  autoComplete="username"
                  name="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  className="w-full bg-transparent text-base-content rounded-lg pl-10 pr-4 py-3 border border-gray-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition-all duration-200"
                  placeholder="Enter your email"
                />
              </div>
            </div>

            <div className="relative">
              <label htmlFor="login-password" className="text-base-content text-sm font-medium mb-1 block">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-base-content w-5 h-5" />
                <input
                  type="password"
                  id="login-password"
                  autoComplete="current-password"
                  name="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  className="w-full bg-transparent text-base-content rounded-lg pl-10 pr-4 py-3 border border-gray-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition-all duration-200"
                  placeholder="Enter your password"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            className="relative w-full bg-indigo-600 text-white py-3 rounded-lg font-medium transition-all duration-300 
              transform hover:bg-indigo-700 hover:scale-[1.02] active:scale-[0.98]
              disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:bg-indigo-600
              group flex items-center justify-center space-x-2 overflow-hidden"
          >
            <div className="relative flex items-center justify-center space-x-2">
              {isLoggingIn ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-5 h-5 transform group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </div>
            <div className="absolute inset-0 h-full w-full scale-0 rounded-lg transition-all duration-300 group-hover:scale-100 group-hover:bg-white/10" />
          </button>

          <p className="text-center text-base-content/70 text-sm">
            Don&apos;t have an account?{" "}
            <Link
              to="/signup" state={state}
              className="text-indigo-600 hover:text-indigo-700 transition-colors"
            >
              Sign up
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
