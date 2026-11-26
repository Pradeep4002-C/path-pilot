import { create } from "zustand";
import { axiosInstance, requestError } from "../lib/axios.js";
import { socket } from "../lib/socket.js";
import useGoalsStore from "./useGoalsStore.js";
import useCommunityStore from "./useCommunityStore.js";
import { usePreparationStore } from "./usePreparationStore.js";

function clearPrivateState() {
  socket.disconnect();
  useGoalsStore.getState().reset();
  useCommunityStore.getState().reset();
  usePreparationStore.getState().reset();
}
import toast from "react-hot-toast";

let authCheck;

export const useAuthStore = create((set, get) => {
  async function submit(kind, pending, data, message) {
    const errorField = `${kind}Error`;
    if (get()[pending]) return false;
    set({ [pending]: true, [errorField]: null });
    try {
      const res = await axiosInstance.post(`/auth/${kind}`, data);
      set({ authUser: res.data, sessionError: null, sessionExpired: false });
      toast.success(message);
      return true;
    } catch (error) {
      const fallback = kind === "signup" ? "Could not create your account." : "Could not log in.";
      set({ [errorField]: requestError(error, fallback) });
      return false;
    } finally {
      set({ [pending]: false });
    }
  }

  return {
    authUser: null,
    sessionError: null,
    sessionExpired: false,
    loginError: null,
    signupError: null,
    clearAuthFormError: (kind) => set({ [`${kind}Error`]: null }),
    isSigningUp: false,
    isLoggingIn: false,
    isLoggingOut: false,
    isUpdatingProfile: false,
    isCheckingAuth: true,

    checkAuth: () => {
      if (authCheck) return authCheck;
      set({ isCheckingAuth: true, sessionError: null });
      authCheck = axiosInstance.get("/auth/check").then(({ data }) => {
        set({ authUser: data, sessionExpired: false });
      }).catch((error) => {
        set(error.response?.status === 401
          ? { authUser: null }
          : { sessionError: requestError(error, "Account service is unavailable") });
      }).finally(() => {
        set({ isCheckingAuth: false });
        authCheck = undefined;
      });
      return authCheck;
    },

    signup: (data) => submit("signup", "isSigningUp", data, "Account created"),
    login: (data) => submit("login", "isLoggingIn", data, "Signed in"),

    logout: async () => {
      if (get().isLoggingOut) return false;
      set({ isLoggingOut: true });
      try {
        await axiosInstance.post("/auth/logout");
        clearPrivateState();
        set({ authUser: null, sessionError: null, sessionExpired: false });
        toast.success("Signed out");
        return true;
      } catch (error) {
        toast.error(requestError(error, "Could not sign out"));
        return false;
      } finally {
        set({ isLoggingOut: false });
      }
    },

    updateProfile: async (data) => {
      set({ isUpdatingProfile: true });
      try {
        const res = await axiosInstance.put("/auth/update-profile", data);
        set({ authUser: res.data });
        toast.success("Profile photo updated");
        return true;
      } catch (error) {
        toast.error(requestError(error, "Could not update the profile photo"));
        return false;
      } finally {
        set({ isUpdatingProfile: false });
      }
    },
  };
});

axiosInstance.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && error.config?.url !== "/auth/check" &&
      useAuthStore.getState().authUser) {
    clearPrivateState();
    useAuthStore.setState({ authUser: null, sessionExpired: true, sessionError: null });
    toast.error("Your session expired. Sign in again.");
  }
  return Promise.reject(error);
});
