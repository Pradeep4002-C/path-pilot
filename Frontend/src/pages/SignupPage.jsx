import { useState } from "react";
import { Mail, Lock, User, ArrowRight } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuthStore } from "../store/useAuthStore";

const SignupPage = () => {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    agreeToTerms: false,
  });

  const { signup, isSigningUp } = useAuthStore();
  const { state } = useLocation();
  const termsUrl = import.meta.env.VITE_TERMS_URL;
  const privacyUrl = import.meta.env.VITE_PRIVACY_URL;

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    if (name.includes('.')) {
      // Handle nested preferences
      const [parent, child] = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: type === "checkbox" ? checked : value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: type === "checkbox" ? checked : value
      }));
    }
  };

  const validateForm = () => {
    if (!formData.fullName.trim()) return toast.error("Full name is required");
    if (!formData.email.trim()) return toast.error("Email is required");
    if (!/\S+@\S+\.\S+/.test(formData.email)) return toast.error("Invalid email format");
    if (!formData.password) return toast.error("Password is required");
    if (formData.password.length < 6) return toast.error("Password must be at least 6 characters");
    if (new TextEncoder().encode(formData.password).length > 72) return toast.error("Password exceeds 72 UTF-8 bytes");
    if (formData.password !== formData.confirmPassword) return toast.error("Passwords do not match");

    return true;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const success = validateForm();
    if (success === true && !isSigningUp) {
      const { fullName, email, password } = formData;
      signup({ fullName: fullName.trim(), email: email.trim(), password });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8 bg-transparent p-8 rounded-xl shadow-2xl transform transition-all duration-500 hover:scale-[1.01]">
        <div className="text-center">
          <h2 className="text-4xl font-bold text-base-content mb-2">Join PathPilot</h2>
          <p className="text-base-content/70">Start your placement journey today</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <div className="space-y-4">
            {/* Existing fields remain the same */}
            <div className="relative">
              <label htmlFor="signup-fullName" className="text-base-content/80 text-sm font-medium mb-1 block">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-base-content w-5 h-5" />
                <input
                  type="text"
                  id="signup-fullName" autoComplete="name" name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  required
                  className="w-full bg-transparent text-base-content rounded-lg pl-10 pr-4 py-3 border border-gray-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition-all duration-200"
                  placeholder="Enter your full name"
                />
              </div>
            </div>

            {/* Email field remains the same */}
            <div className="relative">
              <label htmlFor="signup-email" className="text-base-content/80 text-sm font-medium mb-1 block">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-base-content w-5 h-5" />
                <input
                  type="email"
                  id="signup-email" autoComplete="username" name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  className="w-full bg-transparent text-base-content rounded-lg pl-10 pr-4 py-3 border border-gray-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition-all duration-200"
                  placeholder="Enter your email"
                />
              </div>
            </div>

            {/* Password fields remain the same */}
            <div className="relative">
              <label htmlFor="signup-password" className="text-base-content/80 text-sm font-medium mb-1 block">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-base-content w-5 h-5" />
                <input
                  type="password"
                  id="signup-password" autoComplete="new-password" name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  required
                  className="w-full bg-transparent text-base-content rounded-lg pl-10 pr-4 py-3 border border-gray-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition-all duration-200"
                  placeholder="Create a password"
                />
              </div>
            </div>

            <div className="relative">
              <label htmlFor="signup-confirmPassword" className="text-base-content/80 text-sm font-medium mb-1 block">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-base-content w-5 h-5" />
                <input
                  type="password"
                  id="signup-confirmPassword" autoComplete="new-password" name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  required
                  className="w-full bg-transparent text-base-content rounded-lg pl-10 pr-4 py-3 border border-gray-200 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition-all duration-200"
                  placeholder="Confirm your password"
                />
              </div>
            </div>
          </div>

          {/* Terms and Submit button remain the same */}
          {termsUrl && privacyUrl && <div className="flex items-center">
            <input
              type="checkbox"
              id="signup-terms"
              name="agreeToTerms"
              checked={formData.agreeToTerms}
              onChange={handleInputChange}
              required
              className="h-4 w-4 rounded border-gray-300 bg-white text-indigo-600 focus:ring-indigo-600"
            />
            <label htmlFor="signup-terms" className="ml-2 text-sm text-base-content/80">
              I agree to the{" "}
              <a href={termsUrl} className="link">Terms of Service</a>{" "}
              and{" "}
              <a href={privacyUrl} className="link">Privacy Policy</a>
            </label>
          </div>}

          <button
            type="submit"
            disabled={isSigningUp}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-medium transition-all duration-300 transform hover:scale-[1.02] flex items-center justify-center group"
          >
            {isSigningUp ? "Creating account…" : "Create Account"}
            <ArrowRight className="ml-2 w-5 h-5 transform group-hover:translate-x-1 transition-transform" />
          </button>

          <p className="text-center text-base-content/70 text-sm">
            Already have an account?{" "}
            <Link to="/login" state={state} className="text-indigo-600 hover:text-indigo-700 transition-colors">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default SignupPage;